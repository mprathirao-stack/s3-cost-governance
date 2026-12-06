import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

/** Open a page and wait until React is running, so clicks and typing work. */
const open = async (page: Page, path: string) => {
	await page.goto(path);
	await page.locator("html.hydrated").waitFor();
};

test("the overview rolls spend up from the datasets", async ({ page }) => {
	await open(page, "/");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("S3 spend is $730,056 a month");
	await expect(
		page.getByText("$120,056 over the combined team budgets, $32,000 of it with no owner"),
	).toBeVisible();
	await expect(page.getByRole("link", { name: /^Open team/ })).toHaveCount(6);
});

test("the teams API serves the same spend the overview shows", async ({ request }) => {
	const res = await request.get("/api/teams");
	expect(res.ok()).toBe(true);
	const teams = await res.json();
	expect(teams).toHaveLength(6);
	const spend = teams.reduce((total: number, t: { spend: number }) => total + t.spend, 0);
	expect(spend).toBe(698056);
	expect(teams[0].status).toBe("over budget");
});

test("overview → team → person shows an overdue review escalating", async ({ page }) => {
	await open(page, "/");
	await page.getByRole("link", { name: "Open team: Data Platform" }).click();
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Renee Castellanos");

	await page.getByRole("link", { name: "Datasets: Sam Patel" }).click();
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Sam Patel");
	await expect(page.getByRole("heading", { name: "Review overdue: escalating" })).toBeVisible();
	// The chain climbs to the CEO: each step is a face, a name and a role.
	await expect(page.getByRole("listitem").filter({ hasText: "CEO" })).toContainText("Chris Anderson");
});

test("approving a request updates the queue and the pending count", async ({ page }) => {
	await open(page, "/approvals?status=pending");
	const nav = page.getByRole("navigation", { name: "Main" });
	await expect(nav.getByRole("link", { name: /Approvals\s*5 pending/ })).toBeVisible();

	await page.getByRole("button", { name: "Review nightly-backups" }).click();
	const panel = page.getByRole("dialog");
	await panel.getByRole("button", { name: "Approve as Renee Castellanos (Manager)" }).click();
	await expect(panel.getByText("This request is approved")).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: "Review nightly-backups" })).toHaveCount(0);
	await expect(nav.getByRole("link", { name: /Approvals\s*4 pending/ })).toBeVisible();
	await expect(page.getByText("4 waiting for a decision")).toBeVisible();
});

test("an owner proposes shorter retention and it reaches the approvals queue", async ({ page }) => {
	await open(page, "/datasets/d24");
	const days = page.getByLabel("New retention (days)");
	await days.fill("180");
	await expect(page.getByText("estimated saving $6,082/mo")).toBeVisible();
	await page.getByRole("button", { name: "Send for approval" }).click();

	await page.getByRole("link", { name: "approvals queue" }).click();
	await expect(page.getByRole("button", { name: "Review campaign-perf-analytics" })).toBeVisible();
});

test("a proposal that isn't shorter is refused with a reason", async ({ page }) => {
	await open(page, "/datasets/d24");
	await page.getByLabel("New retention (days)").fill("365");
	await page.getByRole("button", { name: "Send for approval" }).click();
	await expect(page.getByRole("alert")).toContainText("must be shorter than the current 365 days");
});

test("raising a budget brings a team back within it", async ({ page }) => {
	await open(page, "/budgets");
	const row = page.getByRole("row", { name: /Data Platform/ });
	await expect(row.getByText("Over budget")).toBeVisible();

	await page.getByLabel("Monthly budget for Data Platform").fill("140000");
	await expect(row.getByText("Within budget")).toBeVisible();
});

test("a negative budget is refused and changes nothing", async ({ page }) => {
	await open(page, "/budgets");
	await page.getByLabel("Monthly budget for Data Platform").fill("-5");
	await expect(page.getByRole("alert")).toHaveText("A budget can't be negative.");
	await expect(page.getByRole("row", { name: /Data Platform/ }).getByText("Over budget")).toBeVisible();
});

test("the theme button reaches dark mode", async ({ page }) => {
	await open(page, "/");
	const toggle = page.getByRole("button", { name: /Theme/ });
	// light → dark → system: at most two clicks from any starting point
	for (let i = 0; i < 3 && !(await page.locator("html.dark").count()); i++) await toggle.click();
	await expect(page.locator("html")).toHaveClass(/dark/);
});

test("an unknown address shows the not-found page", async ({ page }) => {
	await open(page, "/no-such-page");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page doesn't exist");
	await page.getByRole("link", { name: "Back to the home page" }).click();
	await expect(page).toHaveURL("/");
});

test("reset puts typed budgets back, not just the totals", async ({ page }) => {
	await open(page, "/budgets");
	const input = page.getByLabel("Monthly budget for Data Platform");
	await input.fill("140000");
	await page.getByRole("button", { name: "Reset the demo" }).click();
	await expect(input).toHaveValue("100000");
	await expect(page.getByRole("row", { name: /Data Platform/ }).getByText("Over budget")).toBeVisible();
});

test("an unknown dataset, team or person is a real 404; a known one names the tab", async ({ page }) => {
	for (const path of ["/datasets/nope", "/teams/nope", "/people/nope"]) {
		const res = await page.goto(path);
		expect(res?.status()).toBe(404);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page doesn't exist");
	}
	await open(page, "/datasets/d1");
	await expect(page).toHaveTitle("clickstream-raw · S3 Cost Governance");
});

test("a manager's link opens only their team's requests, and the queue downloads as CSV", async ({
	page,
}) => {
	await open(page, "/teams/m2");
	await page.getByRole("link", { name: /^Review .*'s requests$/ }).click();
	await expect(page).toHaveURL(/team=m2/);
	await expect(page.getByRole("button", { name: /^Review / })).toHaveCount(1);
	await expect(page.getByRole("button", { name: "Review legacy-reports-backup" })).toBeVisible();

	const download = page.waitForEvent("download");
	await page.getByRole("button", { name: "Download CSV" }).click();
	const file = await download;
	expect(file.suggestedFilename()).toBe("cleanup-requests.csv");
	const lines = (await readFile(await file.path(), "utf8")).trimEnd().split("\r\n");
	expect(lines).toHaveLength(2);
	expect(lines[1]).toContain("legacy-reports-backup");
});

test("a first-time visitor gets a guide that can be closed", async ({ page }) => {
	await open(page, "/");
	const guide = page.getByRole("region", { name: "New here? Three things to try" });
	await expect(guide).toBeVisible();
	await guide.getByRole("link", { name: "Platform Ops" }).click();
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Adam Kowalski");

	await page.getByRole("link", { name: "Overview" }).click();
	await page.getByRole("button", { name: "Close the guide" }).click();
	await expect(guide).toHaveCount(0);
});

test("keyboard focus lands on the page heading when the pressed button disappears", async ({ page }) => {
	await open(page, "/");
	await page.getByRole("button", { name: "Close the guide" }).press("Enter");
	await expect(page.getByRole("heading", { level: 1 })).toBeFocused();

	await open(page, "/budgets");
	await page.getByLabel("Monthly budget for Data Platform").fill("140000");
	await page.getByRole("button", { name: "Reset the demo" }).press("Enter");
	await expect(page.getByRole("button", { name: "Reset the demo" })).toHaveCount(0);
	await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("a deletion needs two signatures, and a rejection needs a reason", async ({ page }) => {
	await open(page, "/approvals?status=pending&request=ar2");
	const panel = page.getByRole("dialog");
	await expect(panel.getByText("Deleting data needs a second approver.")).toBeVisible();

	await panel.getByRole("button", { name: "Approve as Renee Castellanos (Manager)" }).click();
	await expect(
		panel.getByRole("button", { name: "Approve as Dana Whitfield (Senior Manager)" }),
	).toBeVisible();

	await panel.getByRole("button", { name: "Reject" }).click();
	await expect(panel.getByRole("alert")).toContainText("Say why");
	await panel.getByLabel(/Comment/).fill("Audit still reads these partitions.");
	await panel.getByRole("button", { name: "Reject" }).click();
	await expect(panel.getByText("This request is rejected")).toBeVisible();
	await expect(panel.getByText("“Audit still reads these partitions.”")).toBeVisible();
});

test("an owner asks to move cold data to a cheaper storage class", async ({ page }) => {
	await open(page, "/datasets/d3");
	await expect(page.getByText("Recommended because")).toBeVisible();
	await expect(page.getByRole("note")).toContainText("Move 30 TB to Infrequent Access");
	await page.getByRole("button", { name: "Request this move" }).click();
	await page.getByRole("link", { name: "approvals queue" }).click();
	await page.getByLabel("Type").click();
	await page.getByRole("option", { name: "Storage class change" }).click();
	await expect(page.getByRole("button", { name: "Review nightly-backups" })).toBeVisible();
});

test("claiming unowned storage gives it an owner and raises coverage", async ({ page }) => {
	await open(page, "/unowned");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("$32,000 a month has no owner");
	await page.getByRole("button", { name: "Claim vendor-feed-landing" }).click();
	await page.getByRole("link", { name: "Open vendor-feed-landing" }).click();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("vendor-feed-landing");
	await expect(page.getByText("Jamie Ortiz", { exact: true })).toBeVisible();

	await page.getByRole("link", { name: "Overview" }).click();
	await expect(page.getByText("$19,400/mo")).toBeVisible();
});

test("changing the policy changes the flags everywhere", async ({ page }) => {
	await open(page, "/policy");
	await page.getByLabel("Glacier after (days)").fill("50");
	await expect(page.getByRole("alert")).toContainText("Keep it above the Infrequent Access line");

	// nightly-backups was last read 92 days ago: past a 90-day line, short of a 100-day one
	await page.getByLabel("Infrequent Access after (days)").fill("100");
	await page.getByRole("link", { name: /^Approvals/ }).click();
	await page.getByRole("link", { name: "nightly-backups" }).click();
	await expect(page.getByText("Nothing to move")).toBeVisible();
	await expect(page.getByRole("note")).not.toContainText("Cheaper storage class");
});

test("spend can be grouped four ways and walks from last month to this month", async ({ page }) => {
	await open(page, "/");
	await expect(page.getByText("$655,000")).toBeVisible();
	await page.getByRole("tab", { name: "storage class" }).click();
	await expect(page.getByRole("rowheader", { name: "Glacier Instant Retrieval" })).toBeVisible();
	await page.getByRole("tab", { name: "team" }).click();
	await expect(page.getByRole("rowheader", { name: "No owner" })).toBeVisible();
});

test("the tab row fits its height, so no browser draws a scrollbar beside it", async ({ page }) => {
	// Headless Chrome hides scrollbars, so measure the cause: content taller than the row.
	for (const width of [1242, 390]) {
		await page.setViewportSize({ width, height: 800 });
		await open(page, "/unowned");
		const nav = page.getByRole("navigation", { name: "Main" });
		const extra = await nav.evaluate((n) => n.scrollHeight - n.clientHeight);
		expect(extra).toBe(0);
	}
});

test("the mock AWS files can be opened, imported, and the rejected lines downloaded", async ({
	page,
	request,
}) => {
	await open(page, "/import");
	// Download gets the file; Open shows the same text in the browser instead of downloading it.
	for (const name of ["Cost and Usage Report", "Storage Lens export"]) {
		const download = await page.getByRole("link", { name: `Download ${name}` }).getAttribute("href");
		const open = await page.getByRole("link", { name: `Open ${name}` }).getAttribute("href");
		const file = await request.get(download ?? "");
		const shown = await request.get(open ?? "");
		expect(file.ok()).toBe(true);
		expect(shown.headers()["content-type"]).toBe("text/plain; charset=utf-8");
		expect(shown.headers()["content-disposition"]).toMatch(/^inline/);
		expect(await shown.text()).toBe(await file.text());
	}
	expect((await request.get("/api/sample/nope.csv")).status()).toBe(404);
	await expect(page.getByRole("cell", { name: "clickstream", exact: true }).first()).toBeVisible();

	await page.getByRole("button", { name: "Run the import" }).click();
	await expect(page.getByRole("status")).toContainText(
		"The bill reconciles to the cent: $730,056.00 charged + $1,523.06 left out + $1,662.37 rejected = $733,241.43",
	);
	await expect(page.getByText("Matches", { exact: true })).toHaveCount(7);

	const download = page.waitForEvent("download");
	await page.getByRole("button", { name: "Download CSV" }).click();
	const file = await download;
	expect(file.suggestedFilename()).toBe("rejected-lines.csv");
	const lines = (await readFile(await file.path(), "utf8")).trimEnd().split("\r\n");
	expect(lines).toHaveLength(6);
	expect(lines[0]).toBe("file,line,resource,amount_usd,reason");
});

test("the import's results have no accessibility problems axe can find", async ({ page }) => {
	for (const colorScheme of ["light", "dark"] as const) {
		await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
		await open(page, "/import");
		await page.getByRole("button", { name: "Run the import" }).click();
		await expect(page.getByRole("status")).toBeVisible();
		const results = await new AxeBuilder({ page }).analyze();
		expect(results.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`))).toEqual(
			[],
		);
	}
});

const PAGES = [
	"/",
	"/teams/m1",
	"/people/e3",
	"/datasets/d1",
	"/budgets",
	"/approvals",
	"/approvals?request=ar5",
	"/unowned",
	"/policy",
	"/import",
];

for (const colorScheme of ["light", "dark"] as const) {
	for (const path of PAGES) {
		test(`no accessibility problems axe can find on ${path} (${colorScheme})`, async ({ page }) => {
			// Reduced motion: nothing mid-animation, so colours measure true.
			await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
			await open(page, path);
			const results = await new AxeBuilder({ page }).analyze();
			expect(results.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`))).toEqual(
				[],
			);
		});
	}
}

for (const path of [
	"/",
	"/teams/m1",
	"/people/e1",
	"/datasets/d1",
	"/budgets",
	"/approvals",
	"/approvals?request=ar2",
	"/unowned",
	"/policy",
	"/import",
]) {
	test(`on a phone, ${path} fits the screen with no sideways scrolling`, async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, path);
		const sideways = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(sideways).toBe(0);
	});
}

test("every page says it's a proof of concept on synthetic data", async ({ page }) => {
	for (const path of ["/", "/approvals", "/datasets/d1"]) {
		await open(page, path);
		await expect(page.getByRole("complementary", { name: "About this demo" })).toContainText(
			"Proof of concept",
		);
		await expect(page.getByRole("contentinfo")).toContainText("Everything in it is synthetic");
	}
});
