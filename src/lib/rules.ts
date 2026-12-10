import { usd } from "./format";
import type {
	Approval,
	ApprovalStatus,
	ApprovalType,
	Dataset,
	DatasetType,
	Decision,
	Employee,
	Portfolio,
	StorageClass,
	UnownedPrefix,
} from "./model";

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

/** Everything on the bill: datasets with an owner, plus storage nobody has claimed yet. */
export const orgSpend = (p: Portfolio) => ownedSpend(p) + unownedSpend(p);
export const ownedSpend = (p: Portfolio) => sum(p.datasets.map((d) => d.spend));
export const unownedSpend = (p: Portfolio) => sum(p.unowned.map((u) => u.spend));

/** The share of spend that has an owner: 1 means every dollar is attributed. */
export const ownershipCoverage = (p: Portfolio) => {
	const total = orgSpend(p);
	return total === 0 ? 1 : ownedSpend(p) / total;
};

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
	daysBetween(employee.lastReviewedAt, p.asOf) > p.policy.reviewDueDays;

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

// --- storage-class tiering ----------------------------------------------------------------------

/**
 * S3 list prices per GB-month (us-east-1, first 50 TB; aws.amazon.com/s3/pricing). Only the
 * ratios matter here: moving data from Standard to Infrequent Access cuts its storage cost by
 * 1 - 0.0125 / 0.023, about 46%. Retrieval fees and minimum storage days are left out, which is
 * why every saving is shown as an estimate.
 */
export const STORAGE_PRICE_PER_GB: Record<StorageClass, number> = {
	Standard: 0.023,
	"Infrequent Access": 0.0125,
	"Glacier Instant Retrieval": 0.004,
};

const CLASS_ORDER: StorageClass[] = ["Standard", "Infrequent Access", "Glacier Instant Retrieval"];
const cheaper = (a: StorageClass, b: StorageClass) => CLASS_ORDER.indexOf(a) > CLASS_ORDER.indexOf(b);

/** The cheapest class the policy allows for data that hasn't been read in `days`. */
export const classForAge = (p: Portfolio, days: number): StorageClass =>
	days >= p.policy.glacierAfterDays
		? "Glacier Instant Retrieval"
		: days >= p.policy.infrequentAfterDays
			? "Infrequent Access"
			: "Standard";

/** How much cheaper per GB the target class is than the current one: 0.46 for Standard → IA. */
export const priceCut = (from: StorageClass, to: StorageClass) =>
	1 - STORAGE_PRICE_PER_GB[to] / STORAGE_PRICE_PER_GB[from];

export type TierMove = { to: StorageClass; sizeTb: number; savings: number };
export type TieringPlan = { moves: TierMove[]; sizeTb: number; savings: number; because: string };

/**
 * Which data could move to a cheaper storage class, and roughly what that saves a month.
 * With partition ages, each age bin moves on its own; without them, the whole dataset moves
 * when nothing in it has been read for long enough. Spend is split by size, so a bin holding a
 * third of the data carries a third of the spend. Null when nothing can move.
 */
export const tieringPlan = (p: Portfolio, d: Dataset | UnownedPrefix): TieringPlan | null => {
	const parts = "employeeId" in d ? p.partitions[d.id] : undefined;
	const bins = parts?.bins ?? [{ range: "all", minDays: d.lastAccessedDays, sizeTb: d.sizeTb }];
	const totalTb = sum(bins.map((b) => b.sizeTb));
	if (totalTb === 0) return null;

	const byClass = new Map<StorageClass, TierMove>();
	for (const bin of bins) {
		const to = classForAge(p, bin.minDays);
		if (!cheaper(to, d.storageClass)) continue;
		const move = byClass.get(to) ?? { to, sizeTb: 0, savings: 0 };
		move.sizeTb += bin.sizeTb;
		move.savings += d.spend * (bin.sizeTb / totalTb) * priceCut(d.storageClass, to);
		byClass.set(to, move);
	}
	const moves = [...byClass.values()].map((m) => ({
		...m,
		sizeTb: round1(m.sizeTb),
		savings: Math.round(m.savings),
	}));
	const [first] = moves;
	if (!first) return null;

	const age = first.to === "Infrequent Access" ? p.policy.infrequentAfterDays : p.policy.glacierAfterDays;
	const because = parts
		? `${tbText(sum(moves.map((m) => m.sizeTb)))} of ${tbText(totalTb)} hasn't been read in ${age}+ days, and ${first.to} costs ${Math.round(priceCut(d.storageClass, first.to) * 100)}% less per GB than ${d.storageClass}.`
		: `Nothing in it has been read for ${d.lastAccessedDays} days (the policy allows ${first.to} after ${age}), and ${first.to} costs ${Math.round(priceCut(d.storageClass, first.to) * 100)}% less per GB than ${d.storageClass}.`;
	return {
		moves,
		sizeTb: round1(sum(moves.map((m) => m.sizeTb))),
		savings: sum(moves.map((m) => m.savings)),
		because,
	};
};

const round1 = (n: number) => Math.round(n * 10) / 10;
const tbText = (n: number) => `${round1(n).toLocaleString("en-US")} TB`;

/** "Move 10.1 TB to Infrequent Access and 12.4 TB to Glacier Instant Retrieval" */
export const describeTierPlan = (plan: TieringPlan) =>
	`Move ${plan.moves.map((m) => `${tbText(m.sizeTb)} to ${m.to}`).join(" and ")}`;

/** Every tiering opportunity in the org, biggest saving first. */
export const tieringOpportunities = (p: Portfolio) =>
	p.datasets
		.map((d) => ({ d, plan: tieringPlan(p, d) }))
		.filter((x): x is { d: Dataset; plan: TieringPlan } => x.plan !== null)
		.sort((a, b) => b.plan.savings - a.plan.savings);

// --- spend change -------------------------------------------------------------------------------

/** Month-over-month growth as a share (0.25 = +25%); Infinity for something with no last month. */
export const growth = (r: { spend: number; lastMonthSpend?: number }) =>
	r.lastMonthSpend === undefined || r.lastMonthSpend === 0
		? Number.POSITIVE_INFINITY
		: (r.spend - r.lastMonthSpend) / r.lastMonthSpend;

/** A sudden jump: growth past the policy share *and* past the policy dollar floor. */
export const isSpike = (p: Portfolio, r: { spend: number; lastMonthSpend?: number }) =>
	r.lastMonthSpend !== undefined &&
	growth(r) >= p.policy.spikeGrowth &&
	r.spend - r.lastMonthSpend >= p.policy.spikeMinUsd;

export type Mover = {
	id: string;
	name: string;
	kind: "dataset" | "unowned";
	lastMonth: number;
	thisMonth: number;
	change: number;
	reason: string;
};

/**
 * The walk from last month's bill to this month's, in four steps that add up exactly:
 * new datasets, growth, reductions, and unowned storage. Plus the biggest movers with a reason.
 */
export const spendChange = (p: Portfolio) => {
	const lastMonth = p.spendHistory.at(-1)?.spend ?? 0;
	const movers: Mover[] = [];
	let fromNew = 0;
	let grew = 0;
	let shrank = 0;
	for (const d of p.datasets) {
		const before = d.lastMonthSpend ?? 0;
		const change = d.spend - before;
		const isNew = daysBetween(d.createdAt, p.asOf) <= p.policy.newDatasetMaxAgeDays;
		if (isNew) fromNew += change;
		else if (change >= 0) grew += change;
		else shrank += change;
		const approved = p.approvals.find((a) => a.datasetId === d.id && a.status === "approved");
		const reason = isNew
			? `New: created ${d.createdAt}`
			: isSpike(p, d)
				? `Spike: up ${Math.round(growth(d) * 100)}% in a month`
				: change < 0 && approved
					? `Approved cleanup: ${approved.proposedChange.toLowerCase()}`
					: change < 0
						? "Smaller than last month"
						: "Steady growth";
		movers.push({
			id: d.id,
			name: d.name,
			kind: "dataset",
			lastMonth: before,
			thisMonth: d.spend,
			change,
			reason,
		});
	}
	let unowned = 0;
	for (const u of p.unowned) {
		const change = u.spend - (u.lastMonthSpend ?? 0);
		unowned += change;
		movers.push({
			id: u.id,
			name: u.name,
			kind: "unowned",
			lastMonth: u.lastMonthSpend ?? 0,
			thisMonth: u.spend,
			change,
			reason: "No owner",
		});
	}
	const thisMonth = orgSpend(p);
	return {
		lastMonth,
		thisMonth,
		steps: [
			{ label: "New datasets", amount: fromNew },
			{ label: "Growth in existing datasets", amount: grew },
			{ label: "Reductions", amount: shrank },
			{ label: "Unowned storage", amount: unowned },
		],
		movers: movers.sort((a, b) => Math.abs(b.change) - Math.abs(a.change)),
	};
};

export const GROUPINGS = ["team", "environment", "type", "storage class"] as const;
export type Grouping = (typeof GROUPINGS)[number];

/** This month and last, grouped by team, environment, dataset type or storage class; biggest first. */
export const spendBy = (p: Portfolio, by: Grouping) => {
	const key = (r: Dataset | UnownedPrefix) => {
		if (by === "environment") return r.environment;
		if (by === "type") return r.type;
		if (by === "storage class") return r.storageClass;
		if (!("employeeId" in r)) return "No owner";
		return getManager(p, getEmployee(p, r.employeeId).managerId).team;
	};
	const groups = new Map<string, { group: string; spend: number; lastMonth: number }>();
	for (const r of [...p.datasets, ...p.unowned]) {
		const g = groups.get(key(r)) ?? { group: key(r), spend: 0, lastMonth: 0 };
		g.spend += r.spend;
		g.lastMonth += r.lastMonthSpend ?? 0;
		groups.set(g.group, g);
	}
	return [...groups.values()].sort((a, b) => b.spend - a.spend);
};

// --- forecast checks ----------------------------------------------------------------------------

/** Spend past the forecast by more than the policy tolerance (exactly on the line is fine). */
export const isOverForecast = (p: Portfolio, d: Dataset) =>
	d.forecastSpend !== undefined && d.spend > d.forecastSpend * (1 + p.policy.overForecastTolerance);

/** How far apart actual and forecast are, either way, as a share of the forecast. */
export const forecastGap = (d: Dataset) =>
	d.forecastSpend === undefined || d.forecastSpend === 0
		? 0
		: Math.abs(d.spend - d.forecastSpend) / d.forecastSpend;

/** Forecast and actual so far apart that the forecast needs a second look. */
export const isForecastStale = (p: Portfolio, d: Dataset) => forecastGap(d) > p.policy.staleForecastVariance;

// --- the suggested action for one dataset -------------------------------------------------------

export type Tone = "critical" | "warning" | "good" | "neutral";
/** One next step, what to do, and why the app is suggesting it. */
export type Insight = { tone: Tone; label: string; detail: string; because: string };

/**
 * The single most useful next step for a dataset, in priority order: new + high spend, spend
 * spike, over forecast, stale forecast, cheaper storage class, tighten retention, forecast on
 * track, nothing. Problems come before opportunities, and opportunities before good news.
 */
export const datasetInsight = (p: Portfolio, d: Dataset): Insight => {
	const age = daysBetween(d.createdAt, p.asOf);
	const isNew = age <= p.policy.newDatasetMaxAgeDays;
	const isHighSpend = d.spend >= p.policy.highSpendUsd;
	const retentionCanTighten = d.suggestedRetentionDays < d.currentRetentionDays;

	if (isNew && isHighSpend) {
		return {
			tone: "critical",
			label: "New + high spend",
			detail: `${age}d old with no spend history yet. Tighten retention (for example to ${d.suggestedRetentionDays}d) and submit an initial forecast now.`,
			because: `It's under ${p.policy.newDatasetMaxAgeDays} days old and already spends ${usd(d.spend)}/mo, over the ${usd(p.policy.highSpendUsd)} high-spend line.`,
		};
	}
	if (isSpike(p, d)) {
		const before = d.lastMonthSpend ?? 0;
		return {
			tone: "critical",
			label: "Spend spike",
			detail: `Up from ${usd(before)} to ${usd(d.spend)} in a month. Ask the owner what changed before it becomes the new normal.`,
			because: `It grew ${Math.round(growth(d) * 100)}% (${usd(d.spend - before)}) in a month; the policy flags ${Math.round(p.policy.spikeGrowth * 100)}% and ${usd(p.policy.spikeMinUsd)}.`,
		};
	}
	let onTrack: Insight | null = null;
	if (d.forecastSpend !== undefined) {
		const vs = `Actual ${usd(d.spend)}/mo vs forecast ${usd(d.forecastSpend)}/mo`;
		if (isOverForecast(p, d)) {
			return {
				tone: "warning",
				label: "Over forecast",
				detail: `${vs}: ask the owner and manager to re-forecast.`,
				because: `Spend is more than ${Math.round(p.policy.overForecastTolerance * 100)}% above the owner's forecast.`,
			};
		}
		const variance = forecastGap(d);
		if (isForecastStale(p, d)) {
			return {
				tone: "warning",
				label: "Forecast may be stale",
				detail: `${vs}: check whether the forecast still makes sense.`,
				because: `Actual and forecast are ${Math.round(variance * 100)}% apart; the policy asks for a second look past ${Math.round(p.policy.staleForecastVariance * 100)}%.`,
			};
		}
		onTrack = {
			tone: "good",
			label: "Forecast on track",
			detail: `${vs}.`,
			because: "Spend is within the forecast tolerance.",
		};
	}
	const plan = tieringPlan(p, d);
	if (plan) {
		return {
			tone: "warning",
			label: "Cheaper storage class",
			detail: `${describeTierPlan(plan)}: saves about ${usd(plan.savings)}/mo.`,
			because: plan.because,
		};
	}
	if (retentionCanTighten) {
		return {
			tone: "warning",
			label: "Tighten retention",
			detail: `Tighten retention from ${d.currentRetentionDays}d to ${d.suggestedRetentionDays}d.`,
			because: `Reads stop well before ${d.currentRetentionDays} days: the last read was ${d.lastAccessedDays} days ago, and ${d.suggestedRetentionDays} days covers how this ${d.type.toLowerCase()} data is used.`,
		};
	}
	return (
		onTrack ?? {
			tone: "neutral",
			label: "No action needed",
			detail: "Nothing to do this month.",
			because: "No flags, no cheaper class, and retention already matches use.",
		}
	);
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

/** Why a request needs the senior manager as well, or null when the manager alone decides. */
export const seniorReason = (p: Portfolio, a: Approval) =>
	a.type === "deletion" && p.policy.deletionsNeedSenior
		? "Deleting data needs a second approver."
		: a.estimatedSavings >= p.policy.seniorApprovalUsd
			? `Changes saving ${usd(p.policy.seniorApprovalUsd)}/mo or more need a second approver.`
			: null;

export type StepState = "approved" | "rejected" | "waiting" | "upcoming" | "skipped";
export type ApprovalStep = { role: string; name: string; state: StepState; decision?: Decision };

/**
 * Who has to sign a request, in order, and where each signature stands. A pending request follows
 * today's policy; a decided one shows the signatures it actually got, so changing the policy later
 * never rewrites history.
 */
export const approvalSteps = (p: Portfolio, a: Approval): ApprovalStep[] => {
	if (a.status !== "pending") {
		return a.decisions.map((d) => ({ role: d.role, name: d.by, state: d.decision, decision: d }));
	}
	const { manager } = ownerOf(p, a.datasetId);
	const required = [{ role: "Manager", name: manager.name }];
	if (seniorReason(p, a))
		required.push({ role: "Senior Manager", name: escalationChain(p, manager.id)[1]?.name ?? "" });
	let waitingSeen = false;
	return required.map((step) => {
		const decision = a.decisions.find((d) => d.role === step.role);
		if (decision) return { ...step, state: decision.decision, decision };
		const state: StepState = waitingSeen ? "upcoming" : "waiting";
		waitingSeen = true;
		return { ...step, state };
	});
};

/** The step that can act now, or undefined when nobody can. */
export const currentStep = (p: Portfolio, a: Approval) =>
	approvalSteps(p, a).find((s) => s.state === "waiting");

export type TimelineEvent = { on: string; who: string; what: string; note?: string };

/** The request's history, oldest first: raised, then every signature or refusal with its comment. */
export const approvalTimeline = (p: Portfolio, a: Approval): TimelineEvent[] => {
	const { employee } = ownerOf(p, a.datasetId);
	return [
		{ on: a.createdAt, who: employee.name, what: "Raised the request", note: a.proposedChange },
		...a.decisions.map((d) => ({
			on: d.on,
			who: `${d.by} (${d.role})`,
			what: d.decision === "approved" ? "Approved" : "Rejected",
			note: d.comment,
		})),
	];
};

/**
 * The approver whose turn it is approves or rejects, returning a new list. A rejection needs a
 * reason (it goes in the audit trail); the request is approved once every required step has signed.
 */
export const decideApproval = (
	p: Portfolio,
	approvals: Approval[],
	id: string,
	decision: "approved" | "rejected",
	comment?: string,
) => {
	const target = find(approvals, id, "approval request");
	if (target.status !== "pending") throw new Error(`Request ${id} is already ${target.status}.`);
	const note = comment?.trim() || undefined;
	if (decision === "rejected" && !note)
		throw new Error("Say why it's rejected: the owner and the audit trail need a reason.");
	const step = currentStep(p, target);
	if (!step) throw new Error(`Request ${id} has nobody left to sign.`);

	const signed: Approval = {
		...target,
		decisions: [...target.decisions, { role: step.role, by: step.name, on: p.asOf, decision, comment: note }],
	};
	const done = decision === "rejected" || !currentStep(p, signed);
	const next: Approval = { ...signed, status: done ? decision : "pending" };
	return approvals.map((a) => (a.id === id ? next : a));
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

const alreadyWaiting = (approvals: Approval[], datasetId: string, type: ApprovalType) =>
	approvals.some((a) => a.datasetId === datasetId && a.type === type && a.status === "pending");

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
	if (alreadyWaiting(approvals, datasetId, "retention_change"))
		throw new Error(`A retention change for ${d.name} is already waiting for a decision.`);

	const request: Approval = {
		id: nextApprovalId(approvals),
		datasetId,
		type: "retention_change",
		proposedChange: `Reduce retention from ${d.currentRetentionDays}d to ${newDays}d`,
		estimatedSavings: estimateRetentionSavings(d, newDays),
		status: "pending",
		createdAt: p.asOf,
		decisions: [],
	};
	return [...approvals, request];
};

/** An owner asks to move cold data to a cheaper storage class, as the tiering plan suggests. */
export const proposeTierChange = (p: Portfolio, approvals: Approval[], datasetId: string) => {
	const d = getDataset(p, datasetId);
	const plan = tieringPlan(p, d);
	if (!plan)
		throw new Error(`Nothing in ${d.name} can move to a cheaper storage class under the current policy.`);
	if (alreadyWaiting(approvals, datasetId, "tier_change"))
		throw new Error(`A storage class change for ${d.name} is already waiting for a decision.`);
	const request: Approval = {
		id: nextApprovalId(approvals),
		datasetId,
		type: "tier_change",
		proposedChange: describeTierPlan(plan),
		estimatedSavings: plan.savings,
		status: "pending",
		createdAt: p.asOf,
		decisions: [],
	};
	return [...approvals, request];
};

// --- unowned storage ----------------------------------------------------------------------------

/** Someone claims an unowned prefix: it becomes one of their datasets, and leaves the unowned list. */
export const claimPrefix = (p: Portfolio, prefixId: string, employeeId: string): Dataset => {
	const u = find(p.unowned, prefixId, "unowned prefix");
	getEmployee(p, employeeId);
	return {
		id: u.id,
		employeeId,
		name: u.name,
		s3Path: u.s3Path,
		type: u.type,
		environment: u.environment,
		spend: u.spend,
		lastMonthSpend: u.lastMonthSpend,
		sizeTb: u.sizeTb,
		lastAccessedDays: u.lastAccessedDays,
		currentRetentionDays: u.currentRetentionDays,
		// Nobody has judged its retention yet: the new owner starts from what's set today.
		suggestedRetentionDays: u.currentRetentionDays,
		storageClass: u.storageClass,
		reviewNotes: [],
	};
};

// --- org-level views ----------------------------------------------------------------------------

export const orgSummary = (p: Portfolio, approvals: Approval[]) => ({
	totalSpend: orgSpend(p),
	totalBudget: sum(p.managers.map((m) => m.budget)),
	overBudgetTeams: p.managers.filter((m) => budgetStatus(managerSpend(p, m.id), m.budget).over).length,
	overdueReviews: p.employees.filter((e) => isReviewOverdue(p, e)).length,
	pendingSavings: pendingSavings(p, approvals),
	pendingRequests: approvals.filter((a) => a.status === "pending").length,
	unownedSpend: unownedSpend(p),
	coverage: ownershipCoverage(p),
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

/** Spend per dataset type, in first-seen order (for one person's or team's datasets). */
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
