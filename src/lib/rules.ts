import { usd } from "./format";
import type {
	Approval,
	ApprovalStatus,
	ApprovalType,
	Dataset,
	DatasetType,
	Employee,
	Portfolio,
} from "./model";

/** The governance policy, in one place so it can be read and changed without hunting through pages. */
export const POLICY = {
	/** A person must review their storage at least this often. */
	reviewDueDays: 30,
	/** A dataset this young has no spend history worth forecasting from. */
	newDatasetMaxAgeDays: 45,
	/** Monthly spend at or above this is "high". */
	highSpendUsd: 20_000,
	/** Spend more than this far above forecast means the forecast is broken. */
	overForecastTolerance: 0.05,
	/** Forecast and actual this far apart (either way) means the forecast needs a second look. */
	staleForecastVariance: 0.25,
} as const;

const DAY_MS = 86_400_000;

/** Whole days from `from` to `to` (ISO dates); Infinity when `from` is missing. */
export const daysBetween = (from: string | undefined, to: string) =>
	from === undefined ? Number.POSITIVE_INFINITY : Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

// --- lookups ------------------------------------------------------------------------------------

const find = <T extends { id: string }>(rows: T[], id: string, what: string): T => {
	const row = rows.find((r) => r.id === id);
	if (!row) throw new Error(`There is no ${what} with id ${id}.`);
	return row;
};

export const getManager = (p: Portfolio, id: string) => find(p.managers, id, "manager");
export const getEmployee = (p: Portfolio, id: string) => find(p.employees, id, "employee");
export const getDataset = (p: Portfolio, id: string) => find(p.datasets, id, "dataset");

export const employeesOf = (p: Portfolio, managerId: string) =>
	p.employees.filter((e) => e.managerId === managerId);
export const datasetsOf = (p: Portfolio, employeeId: string) =>
	p.datasets.filter((d) => d.employeeId === employeeId);

/** Who owns a dataset and who they report to. */
export const ownerOf = (p: Portfolio, datasetId: string) => {
	const dataset = getDataset(p, datasetId);
	const employee = getEmployee(p, dataset.employeeId);
	const manager = getManager(p, employee.managerId);
	return { dataset, employee, manager };
};

// --- roll-ups -----------------------------------------------------------------------------------

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export const employeeSpend = (p: Portfolio, employeeId: string) =>
	sum(datasetsOf(p, employeeId).map((d) => d.spend));

export const managerSpend = (p: Portfolio, managerId: string) => {
	getManager(p, managerId);
	return sum(employeesOf(p, managerId).map((e) => employeeSpend(p, e.id)));
};

export const orgSpend = (p: Portfolio) => sum(p.datasets.map((d) => d.spend));

/** How far spend is from budget; spending exactly the budget is within it. */
export const budgetStatus = (spend: number, budget: number) => {
	const delta = spend - budget;
	return { delta, over: delta > 0 };
};

/** How much more a manager handed out to their people than finance gave them (0 if not over). */
export const allocationGap = (p: Portfolio, managerId: string) => {
	const allocated = sum(employeesOf(p, managerId).map((e) => e.budget));
	return Math.max(0, allocated - getManager(p, managerId).budget);
};

// --- reviews and escalation ---------------------------------------------------------------------

export const isReviewOverdue = (p: Portfolio, employee: Employee) =>
	daysBetween(employee.lastReviewedAt, p.asOf) > POLICY.reviewDueDays;

export const escalationChain = (p: Portfolio, managerId: string) => {
	const chain = p.orgChain[managerId];
	if (!chain) throw new Error(`Manager ${managerId} has no escalation chain.`);
	return [
		{ role: "Manager", name: getManager(p, managerId).name },
		{ role: "Senior Manager", name: chain.seniorManager },
		{ role: "Director", name: chain.director },
		{ role: "VP", name: chain.vp },
		{ role: "CEO", name: chain.ceo },
	];
};

// --- the suggested action for one dataset -------------------------------------------------------

export type Tone = "critical" | "warning" | "good" | "neutral";
export type Insight = { tone: Tone; label: string; detail: string };

/**
 * The single most useful next step for a dataset, in priority order:
 * new + high spend, over forecast, stale forecast, forecast on track, tighten retention, nothing.
 */
export const datasetInsight = (p: Portfolio, d: Dataset): Insight => {
	const age = daysBetween(d.createdAt, p.asOf);
	const isNew = age <= POLICY.newDatasetMaxAgeDays;
	const isHighSpend = d.spend >= POLICY.highSpendUsd;
	const retentionCanTighten = d.suggestedRetentionDays < d.currentRetentionDays;

	if (isNew && isHighSpend) {
		return {
			tone: "critical",
			label: "New + high spend",
			detail: `${age}d old with no spend history yet. Tighten retention (e.g. ${d.suggestedRetentionDays}d) and submit an initial forecast now.`,
		};
	}
	if (d.forecastSpend !== undefined) {
		const vs = `Actual ${usd(d.spend)}/mo vs forecast ${usd(d.forecastSpend)}/mo`;
		if (d.spend > d.forecastSpend * (1 + POLICY.overForecastTolerance)) {
			return {
				tone: "warning",
				label: "Over forecast",
				detail: `${vs}: ask the owner and manager to re-forecast.`,
			};
		}
		const variance = d.forecastSpend === 0 ? 0 : Math.abs(d.spend - d.forecastSpend) / d.forecastSpend;
		if (variance > POLICY.staleForecastVariance) {
			return {
				tone: "warning",
				label: "Forecast may be stale",
				detail: `${vs}: check whether the forecast still makes sense.`,
			};
		}
		return { tone: "good", label: "Forecast on track", detail: `${vs}.` };
	}
	if (retentionCanTighten) {
		return {
			tone: "warning",
			label: "Tighten retention",
			detail: `Tighten retention from ${d.currentRetentionDays}d to ${d.suggestedRetentionDays}d.`,
		};
	}
	return { tone: "neutral", label: "No action needed", detail: "Nothing to do this month." };
};

// --- approvals ----------------------------------------------------------------------------------

/** Estimated monthly savings still waiting for a decision, for one manager or the whole org. */
export const pendingSavings = (p: Portfolio, approvals: Approval[], managerId?: string) =>
	sum(
		approvals
			.filter((a) => a.status === "pending")
			.filter((a) => managerId === undefined || ownerOf(p, a.datasetId).manager.id === managerId)
			.map((a) => a.estimatedSavings),
	);

export type ApprovalFilter = {
	status?: ApprovalStatus;
	type?: ApprovalType;
	search?: string;
	/** Only requests for datasets owned by this manager's team. */
	managerId?: string;
};

export const filterApprovals = (p: Portfolio, approvals: Approval[], filter: ApprovalFilter) => {
	const needle = filter.search?.trim().toLowerCase() ?? "";
	return approvals.filter((a) => {
		if (filter.status && a.status !== filter.status) return false;
		if (filter.type && a.type !== filter.type) return false;
		const { dataset, employee, manager } = ownerOf(p, a.datasetId);
		if (filter.managerId && manager.id !== filter.managerId) return false;
		if (!needle) return true;
		return `${dataset.name} ${employee.name}`.toLowerCase().includes(needle);
	});
};

/** Approve or reject a pending request, returning a new list; a decision can't be changed. */
export const decideApproval = (approvals: Approval[], id: string, decision: "approved" | "rejected") => {
	const target = find(approvals, id, "approval request");
	if (target.status !== "pending") throw new Error(`Request ${id} is already ${target.status}.`);
	return approvals.map((a) => (a.id === id ? { ...a, status: decision } : a));
};

/**
 * A rough monthly saving from shorter retention: storage scales with how many days are kept, so
 * keeping `newDays` of `currentRetentionDays` saves that share of spend. An estimate, shown as one.
 */
export const estimateRetentionSavings = (d: Dataset, newDays: number) =>
	newDays >= d.currentRetentionDays ? 0 : Math.round(d.spend * (1 - newDays / d.currentRetentionDays));

const nextApprovalId = (approvals: Approval[]) => {
	const highest = Math.max(0, ...approvals.map((a) => Number(a.id.replace(/\D/g, "")) || 0));
	return `ar${highest + 1}`;
};

/** An owner proposes shorter retention for a dataset: a new pending request for their manager. */
export const proposeRetentionChange = (
	p: Portfolio,
	approvals: Approval[],
	datasetId: string,
	newDays: number,
) => {
	const d = getDataset(p, datasetId);
	if (!Number.isInteger(newDays) || newDays < 1)
		throw new Error("Retention must be a whole number of days, at least 1.");
	if (newDays >= d.currentRetentionDays) {
		throw new Error(`The new retention must be shorter than the current ${d.currentRetentionDays} days.`);
	}
	const waiting = approvals.some(
		(a) => a.datasetId === datasetId && a.type === "retention_change" && a.status === "pending",
	);
	if (waiting) throw new Error(`A retention change for ${d.name} is already waiting for a decision.`);

	const request: Approval = {
		id: nextApprovalId(approvals),
		datasetId,
		type: "retention_change",
		proposedChange: `Reduce retention from ${d.currentRetentionDays}d to ${newDays}d`,
		estimatedSavings: estimateRetentionSavings(d, newDays),
		status: "pending",
		createdAt: p.asOf,
	};
	return [...approvals, request];
};

// --- org-level views ----------------------------------------------------------------------------

export const orgSummary = (p: Portfolio, approvals: Approval[]) => ({
	totalSpend: orgSpend(p),
	totalBudget: sum(p.managers.map((m) => m.budget)),
	overBudgetTeams: p.managers.filter((m) => budgetStatus(managerSpend(p, m.id), m.budget).over).length,
	overdueReviews: p.employees.filter((e) => isReviewOverdue(p, e)).length,
	pendingSavings: pendingSavings(p, approvals),
	pendingRequests: approvals.filter((a) => a.status === "pending").length,
});

/**
 * Each team's monthly spend against the budget finance gave it, most over budget first: the data
 * behind GET /api/teams, so another tool (a finance sheet, a chat bot) can read what the pages show.
 */
export const teamSpendReport = (p: Portfolio) =>
	p.managers
		.map((m) => {
			const spend = managerSpend(p, m.id);
			const { delta, over } = budgetStatus(spend, m.budget);
			return {
				team: m.team,
				manager: m.name,
				spend,
				budget: m.budget,
				overBy: Math.max(0, delta),
				status: over ? "over budget" : "within budget",
			};
		})
		.sort((a, b) => b.spend - b.budget - (a.spend - a.budget));

/** Org spend by month: the stored history, then the current month rolled up from datasets. */
export const spendTrend = (p: Portfolio) => {
	const current = new Date(`${p.asOf}T00:00:00Z`).toLocaleString("en-US", {
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	});
	return [...p.spendHistory, { month: current, spend: orgSpend(p) }];
};

/** Spend per dataset type, in first-seen order. */
export const spendByType = (datasets: Dataset[]) => {
	const totals = new Map<DatasetType, number>();
	for (const d of datasets) totals.set(d.type, (totals.get(d.type) ?? 0) + d.spend);
	return [...totals].map(([type, spend]) => ({ type, spend }));
};

/**
 * Where the first-visit guide points: the team furthest over its budget and the first person whose
 * review is overdue. Either is missing when nothing qualifies (say, after budgets were raised).
 */
export const tourStops = (p: Portfolio) => {
	const furthestOver = p.managers
		.map((m) => ({ m, delta: budgetStatus(managerSpend(p, m.id), m.budget).delta }))
		.filter(({ delta }) => delta > 0)
		.sort((a, b) => b.delta - a.delta)[0]?.m;
	const overdue = p.employees.find((e) => isReviewOverdue(p, e));
	return { overBudgetTeam: furthestOver, overdueReview: overdue };
};
