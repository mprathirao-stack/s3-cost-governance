import { z } from "zod";

/**
 * The data model. Every number shown in the app is rolled up from `datasets`: managers and
 * employees carry budgets, never spend, so a total can't drift from the rows underneath it.
 */

const Id = z.string().min(1);
const Name = z.string().trim().min(1);
const Usd = z.number().nonnegative();
const IsoDate = z.iso.date();
const Days = z.number().int().positive();

export const Manager = z.object({
	id: Id,
	name: Name,
	team: Name,
	/** Monthly S3 budget finance gave this team, in USD. */
	budget: Usd,
});

export const Employee = z.object({
	id: Id,
	managerId: Id,
	name: Name,
	/** Monthly S3 budget the manager allocated to this person, in USD. */
	budget: Usd,
	/** When this person last did their monthly storage review; missing means never. */
	lastReviewedAt: IsoDate.optional(),
});

export const ReviewNote = z.object({
	author: Name,
	date: IsoDate,
	note: z.string().trim().min(1),
});

export const DatasetType = z.enum(["Raw logs", "Analytics", "Backups"]);
export const Environment = z.enum(["Prod", "Staging", "Dev"]);
/** S3 storage classes this app plans with, most expensive first. */
export const StorageClass = z.enum(["Standard", "Infrequent Access", "Glacier Instant Retrieval"]);

export const Dataset = z.object({
	id: Id,
	employeeId: Id,
	name: Name,
	s3Path: z.string().startsWith("s3://"),
	type: DatasetType,
	environment: Environment,
	/** Monthly spend, in USD. */
	spend: Usd,
	sizeTb: z.number().nonnegative(),
	lastAccessedDays: z.number().int().nonnegative(),
	currentRetentionDays: Days,
	suggestedRetentionDays: Days,
	createdAt: IsoDate.optional(),
	/** The owner's forecast of monthly spend, in USD; missing means no forecast yet. */
	forecastSpend: Usd.optional(),
	reviewNotes: z.array(ReviewNote).default([]),
	storageClass: StorageClass.default("Standard"),
	/** Last month's spend, in USD; missing means the dataset didn't exist last month. */
	lastMonthSpend: Usd.optional(),
});

/**
 * Storage nobody has claimed: it's on the bill, so it counts in the org total, but it belongs to
 * no team until someone claims it.
 */
export const UnownedPrefix = z.object({
	id: Id,
	name: Name,
	s3Path: z.string().startsWith("s3://"),
	type: DatasetType,
	environment: Environment,
	spend: Usd,
	lastMonthSpend: Usd.optional(),
	sizeTb: z.number().nonnegative(),
	lastAccessedDays: z.number().int().nonnegative(),
	currentRetentionDays: Days,
	storageClass: StorageClass.default("Standard"),
	/** What the bill or the access logs say about who might own it. */
	hint: z.string().trim().min(1),
	/** The team the hint points to, if any. */
	likelyManagerId: Id.optional(),
});

export const PartitionAges = z.object({
	bins: z
		.array(
			z.object({
				range: z.string().min(1),
				/** The youngest data in this bin, in days since last read: 91 for "91–180d". */
				minDays: z.number().int().nonnegative(),
				sizeTb: z.number().nonnegative(),
			}),
		)
		.min(1),
	unusedFraction: z.number().min(0).max(1),
	candidateDeletionSizeTb: z.number().nonnegative(),
});

export const ApprovalType = z.enum(["retention_change", "deletion", "tier_change"]);
export const ApprovalStatus = z.enum(["pending", "approved", "rejected"]);

/** One signature (or refusal) on a request: the audit trail. */
export const Decision = z.object({
	role: Name,
	by: Name,
	on: IsoDate,
	decision: z.enum(["approved", "rejected"]),
	comment: z.string().trim().min(1).optional(),
});

export const Approval = z.object({
	id: Id,
	datasetId: Id,
	type: ApprovalType,
	proposedChange: z.string().trim().min(1),
	/** Estimated monthly saving if approved, in USD. */
	estimatedSavings: Usd,
	status: ApprovalStatus,
	createdAt: IsoDate,
	decisions: z.array(Decision).default([]),
});

/**
 * The governance policy: business decisions, not code details, so they live with the data and a
 * finance or platform lead can change them on the Policy page.
 */
export const Policy = z.object({
	/** A person must review their storage at least this often. */
	reviewDueDays: Days,
	/** A dataset this young has no spend history worth forecasting from. */
	newDatasetMaxAgeDays: Days,
	/** Monthly spend at or above this is "high". */
	highSpendUsd: Usd,
	/** Spend more than this far above forecast means the forecast is broken (0.05 = 5%). */
	overForecastTolerance: z.number().min(0).max(5),
	/** Forecast and actual this far apart (either way) means the forecast needs a second look. */
	staleForecastVariance: z.number().min(0).max(5),
	/** Month-over-month growth at or above this share is a spike… */
	spikeGrowth: z.number().min(0).max(10),
	/** …if it's also at least this many dollars, so small datasets don't cry wolf. */
	spikeMinUsd: Usd,
	/** Data not read for this many days can move to Infrequent Access. */
	infrequentAfterDays: Days,
	/** Data not read for this many days can move to Glacier Instant Retrieval. */
	glacierAfterDays: Days,
	/** Requests saving at least this much a month also need the senior manager. */
	seniorApprovalUsd: Usd,
	/** Deleting data always needs the senior manager too. */
	deletionsNeedSenior: z.boolean(),
});

export const OrgChain = z.object({
	seniorManager: Name,
	director: Name,
	vp: Name,
	ceo: Name,
});

export const Portfolio = z
	.object({
		/** The fixed "today" of the demo, so every age and overdue flag stays the same. */
		asOf: IsoDate,
		managers: z.array(Manager).min(1),
		employees: z.array(Employee),
		datasets: z.array(Dataset),
		unowned: z.array(UnownedPrefix).default([]),
		policy: Policy,
		partitions: z.record(z.string(), PartitionAges),
		approvals: z.array(Approval),
		orgChain: z.record(z.string(), OrgChain),
		/**
		 * Org-wide spend for the months before `asOf`, oldest first; the current month is rolled up.
		 * The last month must equal the datasets' and unowned prefixes' `lastMonthSpend`, so the
		 * "why spend changed" walk reconciles to the dollar.
		 */
		spendHistory: z.array(z.object({ month: z.string().min(1), spend: Usd })),
	})
	.superRefine((p, ctx) => {
		const ids = (rows: { id: string }[]) => new Set(rows.map((r) => r.id));
		const managers = ids(p.managers);
		const employees = ids(p.employees);
		const datasets = ids([...p.datasets, ...p.unowned]);

		const problem = (path: (string | number)[], message: string) =>
			ctx.addIssue({ code: "custom", path, message });

		for (const [key, rows] of Object.entries({
			managers: p.managers,
			employees: p.employees,
			datasets: [...p.datasets, ...p.unowned],
			approvals: p.approvals,
		})) {
			const seen = new Set<string>();
			rows.forEach((r, i) => {
				if (seen.has(r.id)) problem([key, i, "id"], `duplicate id ${r.id}`);
				seen.add(r.id);
			});
		}
		p.employees.forEach((e, i) => {
			if (!managers.has(e.managerId)) problem(["employees", i, "managerId"], `no manager ${e.managerId}`);
		});
		p.datasets.forEach((d, i) => {
			if (!employees.has(d.employeeId)) problem(["datasets", i, "employeeId"], `no employee ${d.employeeId}`);
		});
		p.approvals.forEach((a, i) => {
			if (!datasets.has(a.datasetId)) problem(["approvals", i, "datasetId"], `no dataset ${a.datasetId}`);
		});
		for (const key of Object.keys(p.partitions)) {
			if (!datasets.has(key)) problem(["partitions", key], `no dataset ${key}`);
		}
		for (const m of p.managers) {
			if (!p.orgChain[m.id]) problem(["orgChain", m.id], `no org chain for manager ${m.id}`);
		}
		p.unowned.forEach((u, i) => {
			if (u.likelyManagerId && !managers.has(u.likelyManagerId))
				problem(["unowned", i, "likelyManagerId"], `no manager ${u.likelyManagerId}`);
		});
		p.approvals.forEach((a, i) => {
			if (a.status !== "pending" && !a.decisions.some((d) => d.decision === a.status))
				problem(["approvals", i, "decisions"], `request ${a.id} is ${a.status} with no decision recorded`);
		});
		if (p.policy.glacierAfterDays <= p.policy.infrequentAfterDays)
			problem(["policy", "glacierAfterDays"], "Glacier must start later than Infrequent Access");
		const lastMonth = p.spendHistory.at(-1);
		if (lastMonth) {
			const rows = [...p.datasets, ...p.unowned];
			const total = Math.round(rows.reduce((t, r) => t + (r.lastMonthSpend ?? 0), 0));
			if (total !== Math.round(lastMonth.spend))
				problem(
					["spendHistory", p.spendHistory.length - 1],
					`${lastMonth.month} is ${lastMonth.spend} but last-month spend adds up to ${total}`,
				);
		}
	});

export type Manager = z.infer<typeof Manager>;
export type Employee = z.infer<typeof Employee>;
export type Dataset = z.infer<typeof Dataset>;
export type DatasetType = z.infer<typeof DatasetType>;
export type Environment = z.infer<typeof Environment>;
export type StorageClass = z.infer<typeof StorageClass>;
export type UnownedPrefix = z.infer<typeof UnownedPrefix>;
export type Decision = z.infer<typeof Decision>;
export type Policy = z.infer<typeof Policy>;
export type PartitionAges = z.infer<typeof PartitionAges>;
export type Approval = z.infer<typeof Approval>;
export type ApprovalType = z.infer<typeof ApprovalType>;
export type ApprovalStatus = z.infer<typeof ApprovalStatus>;
export type OrgChain = z.infer<typeof OrgChain>;
export type ReviewNote = z.infer<typeof ReviewNote>;
export type Portfolio = z.infer<typeof Portfolio>;
export type PortfolioInput = z.input<typeof Portfolio>;
