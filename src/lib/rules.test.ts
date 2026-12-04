import { describe, expect, it } from "bun:test";
import type { Dataset, Portfolio } from "./model";
import {
	allocationGap,
	budgetStatus,
	datasetInsight,
	decideApproval,
	employeeSpend,
	escalationChain,
	estimateRetentionSavings,
	filterApprovals,
	isReviewOverdue,
	managerSpend,
	orgSummary,
	pendingSavings,
	proposeRetentionChange,
	spendByType,
	spendTrend,
	teamSpendReport,
	tourStops,
} from "./rules";
import { portfolio } from "./seed";

const p = portfolio;

const dataset = (id: string): Dataset => {
	const d = p.datasets.find((x) => x.id === id);
	if (!d) throw new Error(`seed has no dataset ${id}`);
	return d;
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
		expect(escalationChain(p, "m1")[0]?.name).toBe("Jane Doe");
	});
});

describe("datasetInsight picks the one most useful action", () => {
	it("new and high spend comes first", () => {
		const i = datasetInsight(p, dataset("d29"));
		expect(i.label).toBe("New + high spend");
		expect(i.tone).toBe("critical");
	});

	it("then spend more than 5% over forecast", () => {
		expect(datasetInsight(p, dataset("d26")).label).toBe("Over forecast");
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

	it("then retention that could be tighter", () => {
		const i = datasetInsight(p, dataset("d3"));
		expect(i.label).toBe("Tighten retention");
		expect(i.detail).toContain("365d to 90d");
	});

	it("otherwise nothing to do", () => {
		expect(datasetInsight(p, dataset("d2")).label).toBe("No action needed");
	});

	it("a new dataset below the spend threshold isn't flagged as new", () => {
		const d = { ...dataset("d29"), spend: 19999 };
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
			totalSpend: 698056,
			totalBudget: 610000,
			overBudgetTeams: 3,
			overdueReviews: 6,
			pendingSavings: 15350,
			pendingRequests: 5,
		});
	});
});

describe("spendTrend", () => {
	it("ends with the current month rolled up from datasets", () => {
		const t = spendTrend(p);
		expect(t).toHaveLength(6);
		expect(t.at(-1)).toEqual({ month: "Jul 2026", spend: 698056 });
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
	it("approves a pending request without changing the original list", () => {
		const next = decideApproval(p.approvals, "ar1", "approved");
		expect(next.find((a) => a.id === "ar1")?.status).toBe("approved");
		expect(p.approvals.find((a) => a.id === "ar1")?.status).toBe("pending");
	});

	it("refuses to decide a request twice", () => {
		expect(() => decideApproval(p.approvals, "ar3", "rejected")).toThrow("already approved");
	});

	it("refuses an unknown request", () => {
		expect(() => decideApproval(p.approvals, "ar999", "approved")).toThrow("ar999");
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
