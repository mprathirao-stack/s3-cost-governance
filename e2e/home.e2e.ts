import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the home page shows the greeting", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hello, world!");
});

test("the theme button reaches dark mode", async ({ page }) => {
	await page.goto("/");
	await page.locator("html.hydrated").waitFor(); // React is running, so the button works
	const toggle = page.getByRole("button", { name: /Theme/ });
	// light → dark → system: at most two clicks from any starting point
	for (let i = 0; i < 3 && !(await page.locator("html.dark").count()); i++) await toggle.click();
	await expect(page.locator("html")).toHaveClass(/dark/);
});

test("an unknown address shows the not-found page", async ({ page }) => {
	await page.goto("/no-such-page");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page doesn't exist");
	await page.getByRole("link", { name: "Back to the home page" }).click();
	await expect(page).toHaveURL("/");
});

for (const colorScheme of ["light", "dark"] as const) {
	test(`no accessibility problems axe can find (${colorScheme})`, async ({ page }) => {
		// Reduced motion: nothing mid-animation or waiting to reveal, so colours measure true.
		await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
		await page.goto("/");
		const results = await new AxeBuilder({ page }).analyze();
		expect(results.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`))).toEqual(
			[],
		);
	});
}
