import { describe, expect, it } from "bun:test";
import type { Dataset, Portfolio } from "./model";
import {
	allocationGap,
	approvalSteps,
	approvalTimeline,
	budgetStatus,
	claimPrefix,
	classForAge,
	datasetInsight,
	decideApproval,
	employeeSpend,
	escalationChain,
	estimateRetentionSavings,
	filterApprovals,
	GROUPINGS,
	isForecastStale,
	isOverForecast,
	isReviewOverdue,
	isSpike,
	managerSpend,
	orgSpend,
	orgSummary,
	ownershipCoverage,
	pendingSavings,
	proposeRetentionChange,
	proposeTierChange,
	seniorReason,
	spendBy,
	spendByType,
	spendChange,
	spendTrend,
	teamSpendReport,
	tieringOpportunities,
	tieringPlan,
	tourStops,
	unownedSpend,
} from "./rules";
import { portfolio } from "./seed";

const p = portfolio;

const dataset = (id: string): Dataset => {
	const d = p.datasets.find((x) => x.id === id);
	if (!d) throw new Error(`seed has no dataset ${id}`);
	return d;
};

const approval = (id: string) => {
	const a = p.approvals.find((x) => x.id === id);
	if (!a) throw new Error(`seed has no approval ${id}`);
	return a;
};

const employee = (id: string) => {
	const e = p.employees.find((x) => x.id === id);
	if (!e) throw new Error(`seed has no employee ${id}`);
	return e;
};

describe("roll-ups", () => {
	it("adds a person's datasets", () => {
		expect(employeeSpend(p, "e1")).toBe(18234 + 15200 + 12244);
	});

	it("adds a manager's people, not a typed-in total", () => {
		expect(managerSpend(p, "m1")).toBe(135808);
		expect(managerSpend(p, "m6")).toBe(187500);
	});

	it("gives zero for someone with no datasets", () => {
		const empty: Portfolio = { ...p, datasets: [] };
		expect(employeeSpend(empty, "e1")).toBe(0);
		expect(managerSpend(empty, "m1")).toBe(0);
	});

	it("fails loudly for an unknown manager", () => {
		expect(() => managerSpend(p, "m999")).toThrow("m999");
	});
});

describe("budgetStatus", () => {
	it("flags spend over budget with the gap", () => {
		expect(budgetStatus(120, 100)).toEqual({ delta: 20, over: true });
	});

	it("treats spend exactly on budget as within it", () => {
		expect(budgetStatus(100, 100)).toEqual({ delta: 0, over: false });
	});

	it("flags any spend against a zero budget", () => {
		expect(budgetStatus(1, 0).over).toBe(true);
	});
});

describe("allocationGap", () => {
	it("shows how far a manager's allocations exceed their own budget", () => {
		expect(allocationGap(p, "m1")).toBe(125000 - 100000);
	});

	it("is zero when allocations match the budget", () => {
		expect(allocationGap(p, "m2")).toBe(0);
	});
});

describe("isReviewOverdue", () => {
	it("is false within 30 days", () => {
		expect(isReviewOverdue(p, employee("e1"))).toBe(false);
	});

	it("is true after 30 days", () => {
		expect(isReviewOverdue(p, employee("e3"))).toBe(true);
	});

	it("is true when never reviewed", () => {
		expect(isReviewOverdue(p, employee("e9"))).toBe(true);
	});

	it("is false on exactly day 30", () => {
		expect(isReviewOverdue(p, { ...employee("e1"), lastReviewedAt: "2026-06-13" })).toBe(false);
		expect(isReviewOverdue(p, { ...employee("e1"), lastReviewedAt: "2026-06-12" })).toBe(true);
	});
});

describe("escalationChain", () => {
	it("goes manager, senior manager, director, VP, CEO", () => {
		expect(escalationChain(p, "m1").map((s) => s.role)).toEqual([
			"Manager",
			"Senior Manager",
			"Director",
			"VP",
			"CEO",
		]);
		expect(escalationChain(p, "m1")[0]?.name).toBe("Renee Castellanos");
	});
});

describe("datasetInsight picks the one most useful action", () => {
	it("new and high spend comes first", () => {
		const i = datasetInsight(p, dataset("d29"));
		expect(i.label).toBe("New + high spend");
		expect(i.tone).toBe("critical");
	});

	it("then a month-over-month spike", () => {
		// d26 went from $15,900 to $21,500: +35% and +$5,600, past both policy lines
		const i = datasetInsight(p, dataset("d26"));
		expect(i.label).toBe("Spend spike");
		expect(i.because).toContain("35%");
	});

	it("then spend more than 5% over forecast", () => {
		expect(datasetInsight(p, { ...dataset("d26"), lastMonthSpend: 21000 }).label).toBe("Over forecast");
	});

	it("exactly 5% over forecast is still on track", () => {
		const d = { ...dataset("d27"), spend: 21000, forecastSpend: 20000 };
		expect(datasetInsight(p, d).label).toBe("Forecast on track");
	});

	it("then a forecast far above actual spend", () => {
		expect(datasetInsight(p, dataset("d33")).label).toBe("Forecast may be stale");
	});

	it("then a forecast that tracks actuals", () => {
		expect(datasetInsight(p, dataset("d27")).tone).toBe("good");
	});

	it("then a cheaper storage class for data nobody reads", () => {
		const i = datasetInsight(p, dataset("d3"));
		expect(i.label).toBe("Cheaper storage class");
		expect(i.detail).toContain("Infrequent Access");
		expect(i.because).toContain("92 days");
	});

	it("then retention that could be tighter", () => {
		const i = datasetInsight(p, dataset("d6"));
		expect(i.label).toBe("Tighten retention");
		expect(i.detail).toContain("365d to 180d");
	});

	it("every suggestion says why", () => {
		for (const d of p.datasets) expect(datasetInsight(p, d).because.length).toBeGreaterThan(10);
	});

	it("otherwise nothing to do", () => {
		expect(datasetInsight(p, dataset("d2")).label).toBe("No action needed");
	});

	it("a new dataset below the spend threshold isn't flagged as new", () => {
		const d = { ...dataset("d29"), spend: 19999, lastMonthSpend: 19000 };
		expect(datasetInsight(p, d).label).toBe("Tighten retention");
	});
});

describe("pendingSavings", () => {
	it("adds only pending requests under a manager", () => {
		expect(pendingSavings(p, p.approvals, "m1")).toBe(4200 + 2850 + 1900);
	});

	it("adds every pending request across the org", () => {
		expect(pendingSavings(p, p.approvals)).toBe(4200 + 2850 + 1900 + 3800 + 2600);
	});
});

describe("orgSummary", () => {
	it("rolls up the whole org", () => {
		expect(orgSummary(p, p.approvals)).toEqual({
			totalSpend: 730056,
			totalBudget: 610000,
			overBudgetTeams: 3,
			overdueReviews: 6,
			pendingSavings: 15350,
			pendingRequests: 5,
			unownedSpend: 32000,
			coverage: 698056 / 730056,
		});
	});
});

describe("spendTrend", () => {
	it("ends with the current month rolled up from datasets", () => {
		const t = spendTrend(p);
		expect(t).toHaveLength(6);
		expect(t.at(-1)).toEqual({ month: "Jul 2026", spend: 730056 });
	});
});

describe("spendByType", () => {
	it("groups spend by dataset type", () => {
		const rows = spendByType(p.datasets.filter((d) => d.employeeId === "e1"));
		expect(rows).toEqual([
			{ type: "Raw logs", spend: 18234 },
			{ type: "Analytics", spend: 15200 },
			{ type: "Backups", spend: 12244 },
		]);
	});
});

describe("filterApprovals", () => {
	it("filters by status", () => {
		expect(filterApprovals(p, p.approvals, { status: "pending" }).map((a) => a.id)).toEqual([
			"ar1",
			"ar2",
			"ar4",
			"ar6",
			"ar8",
		]);
	});

	it("filters by type", () => {
		expect(filterApprovals(p, p.approvals, { type: "deletion" })).toHaveLength(4);
	});

	it("searches dataset and owner names, ignoring case", () => {
		expect(filterApprovals(p, p.approvals, { search: "LEGACY" }).map((a) => a.id)).toEqual(["ar8"]);
		expect(filterApprovals(p, p.approvals, { search: "sam patel" }).map((a) => a.id)).toEqual(["ar4", "ar5"]);
	});

	it("filters by the owner's team, so a manager sees only their own queue", () => {
		expect(filterApprovals(p, p.approvals, { managerId: "m1", status: "pending" }).map((a) => a.id)).toEqual([
			"ar1",
			"ar2",
			"ar4",
		]);
		expect(filterApprovals(p, p.approvals, { managerId: "m2" }).map((a) => a.id)).toEqual(["ar8"]);
	});

	it("shows nothing for a team with no requests", () => {
		expect(filterApprovals(p, p.approvals, { managerId: "m6" })).toEqual([]);
	});
});

describe("decideApproval", () => {
	it("approves a one-step request without changing the original list", () => {
		// ar1 saves $4,200: under the $5,000 line and not a deletion, so the manager alone decides
		const next = decideApproval(p, p.approvals, "ar1", "approved");
		const ar1 = next.find((a) => a.id === "ar1");
		expect(ar1?.status).toBe("approved");
		expect(ar1?.decisions).toEqual([
			{ role: "Manager", by: "Renee Castellanos", on: p.asOf, decision: "approved" },
		]);
		expect(p.approvals.find((a) => a.id === "ar1")?.status).toBe("pending");
	});

	it("keeps a two-step request pending until the senior manager signs", () => {
		// ar2 deletes data, so the senior manager signs after the manager
		const once = decideApproval(p, p.approvals, "ar2", "approved");
		expect(once.find((a) => a.id === "ar2")?.status).toBe("pending");
		const twice = decideApproval(p, once, "ar2", "approved", "Checked with security.");
		const ar2 = twice.find((a) => a.id === "ar2");
		expect(ar2?.status).toBe("approved");
		expect(ar2?.decisions.map((d) => `${d.role}: ${d.by}`)).toEqual([
			"Manager: Renee Castellanos",
			"Senior Manager: Dana Whitfield",
		]);
		expect(ar2?.decisions[1]?.comment).toBe("Checked with security.");
	});

	it("needs a reason to reject, and a rejection ends the request", () => {
		expect(() => decideApproval(p, p.approvals, "ar2", "rejected", "  ")).toThrow("Say why");
		const next = decideApproval(p, p.approvals, "ar2", "rejected", "Still used by audits.");
		expect(next.find((a) => a.id === "ar2")?.status).toBe("rejected");
	});

	it("refuses to decide a request twice", () => {
		expect(() => decideApproval(p, p.approvals, "ar3", "rejected", "no")).toThrow("already approved");
	});

	it("refuses an unknown request", () => {
		expect(() => decideApproval(p, p.approvals, "ar999", "approved")).toThrow("ar999");
	});
});

describe("estimateRetentionSavings", () => {
	it("scales spend by the share of retention removed", () => {
		// 365d → 90d keeps 90/365 of the data, so about 75% of $12,244 is saved
		expect(estimateRetentionSavings(dataset("d3"), 90)).toBe(Math.round(12244 * (1 - 90 / 365)));
	});

	it("is zero when retention isn't shorter", () => {
		expect(estimateRetentionSavings(dataset("d3"), 365)).toBe(0);
		expect(estimateRetentionSavings(dataset("d3"), 400)).toBe(0);
	});
});

describe("proposeRetentionChange", () => {
	// d24 (Reese Coleman) has no requests yet
	it("adds a pending request with an estimated saving", () => {
		const next = proposeRetentionChange(p, p.approvals, "d24", 180);
		const added = next.at(-1);
		expect(next).toHaveLength(p.approvals.length + 1);
		expect(added).toMatchObject({
			datasetId: "d24",
			type: "retention_change",
			status: "pending",
			createdAt: p.asOf,
			proposedChange: "Reduce retention from 365d to 180d",
			estimatedSavings: estimateRetentionSavings(dataset("d24"), 180),
		});
		expect(p.approvals.some((a) => a.datasetId === "d24")).toBe(false);
	});

	it("gives each new request its own id", () => {
		const once = proposeRetentionChange(p, p.approvals, "d24", 180);
		const twice = proposeRetentionChange(p, once, "d2", 365 - 30);
		expect(new Set(twice.map((a) => a.id)).size).toBe(twice.length);
	});

	it("refuses a retention that isn't shorter", () => {
		expect(() => proposeRetentionChange(p, p.approvals, "d24", 365)).toThrow("shorter");
	});

	it("refuses a retention below one day or not a whole number", () => {
		expect(() => proposeRetentionChange(p, p.approvals, "d24", 0)).toThrow();
		expect(() => proposeRetentionChange(p, p.approvals, "d24", 10.5)).toThrow();
	});

	it("refuses a second pending retention change for the same dataset", () => {
		// d3 already has a pending retention change (ar1)
		expect(() => proposeRetentionChange(p, p.approvals, "d3", 60)).toThrow("already waiting");
	});
});

describe("teamSpendReport", () => {
	const report = teamSpendReport(p);

	it("has one row per team, with spend rolled up the same way as the pages", () => {
		expect(report).toHaveLength(p.managers.length);
		for (const row of report) {
			const m = p.managers.find((x) => x.team === row.team);
			expect(m).toBeDefined();
			expect(row.spend).toBe(managerSpend(p, m?.id ?? ""));
		}
	});

	it("lists the team furthest over budget first", () => {
		const gaps = report.map((r) => r.spend - r.budget);
		expect(gaps).toEqual([...gaps].sort((a, b) => b - a));
	});

	it("says over budget only when spend is above budget, and by how much", () => {
		for (const row of report) {
			expect(row.status).toBe(row.spend > row.budget ? "over budget" : "within budget");
			expect(row.overBy).toBe(Math.max(0, row.spend - row.budget));
		}
		expect(report.filter((r) => r.status === "over budget")).toHaveLength(
			orgSummary(p, p.approvals).overBudgetTeams,
		);
	});
});

describe("tourStops", () => {
	it("points at the team furthest over budget and someone with an overdue review", () => {
		const { overBudgetTeam, overdueReview } = tourStops(p);
		const report = teamSpendReport(p);
		expect(overBudgetTeam?.team).toBe(report[0]?.team);
		expect(overdueReview && isReviewOverdue(p, overdueReview)).toBe(true);
	});

	it("has no team to show when every team is within budget", () => {
		const generous: Portfolio = { ...p, managers: p.managers.map((m) => ({ ...m, budget: 10_000_000 })) };
		expect(tourStops(generous).overBudgetTeam).toBeUndefined();
	});
});

describe("tieringPlan", () => {
	const ia = 1 - 0.0125 / 0.023;
	const glacier = 1 - 0.004 / 0.023;

	it("moves a whole dataset nobody has read for 90+ days to Infrequent Access", () => {
		const plan = tieringPlan(p, dataset("d3"));
		expect(plan?.moves).toEqual([{ to: "Infrequent Access", sizeTb: 30, savings: Math.round(12244 * ia) }]);
	});

	it("moves each partition age bin on its own, splitting spend by size", () => {
		// d1: 10.1 TB is 91–180 days old, 12.4 TB is 180+ days old, of 42.1 TB
		const plan = tieringPlan(p, dataset("d1"));
		expect(plan?.moves).toEqual([
			{ to: "Infrequent Access", sizeTb: 10.1, savings: Math.round(((18234 * 10.1) / 42.1) * ia) },
			{
				to: "Glacier Instant Retrieval",
				sizeTb: 12.4,
				savings: Math.round(((18234 * 12.4) / 42.1) * glacier),
			},
		]);
		expect(plan?.sizeTb).toBe(22.5);
	});

	it("moves data already in Infrequent Access on to Glacier once it's old enough", () => {
		// d34 is in Infrequent Access and unread for 190 days
		const plan = tieringPlan(p, dataset("d34"));
		expect(plan?.moves[0]?.to).toBe("Glacier Instant Retrieval");
		expect(plan?.savings).toBe(Math.round(15800 * (1 - 0.004 / 0.0125)));
	});

	it("leaves data that is read often, or already in the cheapest class, alone", () => {
		expect(tieringPlan(p, dataset("d2"))).toBeNull();
		expect(tieringPlan(p, dataset("d23"))).toBeNull();
	});

	it("follows the policy: a later Infrequent Access line leaves d3 where it is", () => {
		const strict = { ...p, policy: { ...p.policy, infrequentAfterDays: 120 } };
		expect(tieringPlan(strict, dataset("d3"))).toBeNull();
	});

	it("lists every opportunity, biggest saving first", () => {
		const all = tieringOpportunities(p);
		expect(all.length).toBeGreaterThan(5);
		const savings = all.map((x) => x.plan.savings);
		expect(savings).toEqual([...savings].sort((a, b) => b - a));
	});
});

describe("classForAge", () => {
	it("uses the policy's day lines, inclusive", () => {
		expect(classForAge(p, 89)).toBe("Standard");
		expect(classForAge(p, 90)).toBe("Infrequent Access");
		expect(classForAge(p, 180)).toBe("Glacier Instant Retrieval");
	});
});

describe("proposeTierChange", () => {
	it("raises a storage class request with the plan's saving", () => {
		const next = proposeTierChange(p, p.approvals, "d3");
		const request = next.at(-1);
		expect(request?.type).toBe("tier_change");
		expect(request?.proposedChange).toBe("Move 30 TB to Infrequent Access");
		expect(request?.estimatedSavings).toBe(tieringPlan(p, dataset("d3"))?.savings);
	});

	it("refuses a dataset with nothing to move, or one already waiting", () => {
		expect(() => proposeTierChange(p, p.approvals, "d2")).toThrow("Nothing in user-events-agg");
		const once = proposeTierChange(p, p.approvals, "d3");
		expect(() => proposeTierChange(p, once, "d3")).toThrow("already waiting");
	});
});

describe("forecast checks", () => {
	it("count a dataset over forecast even when a spike is its top suggestion", () => {
		// edge-cache-logs: $24,000 against a $17,000 forecast, and up 36% in a month
		expect(isOverForecast(p, dataset("d31"))).toBe(true);
		expect(datasetInsight(p, dataset("d31")).label).toBe("Spend spike");
	});

	it("flag a forecast far from actuals either way", () => {
		expect(isForecastStale(p, dataset("d33"))).toBe(true); // $12,000 vs $24,000
		expect(isForecastStale(p, dataset("d27"))).toBe(false); // $19,800 vs $20,000
	});
});

describe("isSpike", () => {
	it("needs both the growth share and the dollar floor", () => {
		expect(isSpike(p, { spend: 1300, lastMonthSpend: 1000 })).toBe(false); // +30% but only $300
		expect(isSpike(p, { spend: 52000, lastMonthSpend: 50000 })).toBe(false); // +$2,000 but only 4%
		expect(isSpike(p, { spend: 12500, lastMonthSpend: 10000 })).toBe(true); // +25% and +$2,500
		expect(isSpike(p, { spend: 9000 })).toBe(false); // no last month to compare with
	});
});

describe("spendChange", () => {
	it("walks from last month to this month exactly", () => {
		const c = spendChange(p);
		expect(c.lastMonth).toBe(655000);
		expect(c.thisMonth).toBe(730056);
		const walked = c.steps.reduce((total, s) => total + s.amount, c.lastMonth);
		expect(walked).toBe(c.thisMonth);
	});

	it("counts the two datasets created in the last 45 days as new", () => {
		const c = spendChange(p);
		expect(c.steps[0]).toEqual({ label: "New datasets", amount: 27400 - 9100 + (26200 - 2400) });
	});

	it("explains a reduction with the cleanup that caused it", () => {
		const d5 = spendChange(p).movers.find((m) => m.id === "d5");
		expect(d5?.change).toBe(-3100);
		expect(d5?.reason).toContain("Approved cleanup");
	});

	it("sorts movers by the size of the change", () => {
		const changes = spendChange(p).movers.map((m) => Math.abs(m.change));
		expect(changes).toEqual([...changes].sort((a, b) => b - a));
	});
});

describe("spendBy", () => {
	it("adds up to the org total whichever way it's grouped", () => {
		for (const by of GROUPINGS) {
			const rows = spendBy(p, by);
			expect(rows.reduce((t, r) => t + r.spend, 0)).toBe(730056);
			expect(rows.reduce((t, r) => t + r.lastMonth, 0)).toBe(655000);
		}
	});

	it("puts unowned storage in its own team row", () => {
		expect(spendBy(p, "team").find((r) => r.group === "No owner")?.spend).toBe(32000);
	});
});

describe("ownership", () => {
	it("counts unowned storage in the org total but not in any team", () => {
		expect(unownedSpend(p)).toBe(32000);
		expect(orgSpend(p)).toBe(698056 + 32000);
		expect(ownershipCoverage(p)).toBeCloseTo(0.956, 3);
	});

	it("claiming a prefix makes it a dataset of that person", () => {
		const d = claimPrefix(p, "u2", "e8");
		expect(d).toMatchObject({ id: "u2", employeeId: "e8", spend: 12600, name: "vendor-feed-landing" });
		expect(() => claimPrefix(p, "u2", "nobody")).toThrow("nobody");
		expect(() => claimPrefix(p, "u99", "e8")).toThrow("u99");
	});
});

describe("approval chain", () => {
	it("needs only the manager for a small change", () => {
		expect(approvalSteps(p, approval("ar1")).map((s) => [s.role, s.name, s.state])).toEqual([
			["Manager", "Renee Castellanos", "waiting"],
		]);
		expect(seniorReason(p, approval("ar1"))).toBeNull();
	});

	it("adds the senior manager for deletions, as the policy says", () => {
		expect(approvalSteps(p, approval("ar2")).map((s) => [s.role, s.state])).toEqual([
			["Manager", "waiting"],
			["Senior Manager", "upcoming"],
		]);
		const lenient = { ...p, policy: { ...p.policy, deletionsNeedSenior: false } };
		expect(approvalSteps(lenient, approval("ar2"))).toHaveLength(1);
	});

	it("adds the senior manager for big savings", () => {
		const strict = { ...p, policy: { ...p.policy, seniorApprovalUsd: 4000 } };
		expect(seniorReason(strict, approval("ar1"))).toContain("$4,000");
	});

	it("shows a decided request as it was decided, whatever the policy says now", () => {
		expect(approvalSteps(p, approval("ar5")).map((s) => [s.name, s.state])).toEqual([
			["Renee Castellanos", "rejected"],
		]);
	});

	it("tells the story: raised, then each decision with its comment", () => {
		const events = approvalTimeline(p, approval("ar5"));
		expect(events.map((e) => e.what)).toEqual(["Raised the request", "Rejected"]);
		expect(events[1]?.note).toContain("incident reviews");
	});
});
