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
});

export const PartitionAges = z.object({
	bins: z.array(z.object({ range: z.string().min(1), sizeTb: z.number().nonnegative() })).min(1),
	unusedFraction: z.number().min(0).max(1),
	candidateDeletionSizeTb: z.number().nonnegative(),
});

export const ApprovalType = z.enum(["retention_change", "deletion"]);
export const ApprovalStatus = z.enum(["pending", "approved", "rejected"]);

export const Approval = z.object({
	id: Id,
	datasetId: Id,
	type: ApprovalType,
	proposedChange: z.string().trim().min(1),
	/** Estimated monthly saving if approved, in USD. */
	estimatedSavings: Usd,
	status: ApprovalStatus,
	createdAt: IsoDate,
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
		partitions: z.record(z.string(), PartitionAges),
		approvals: z.array(Approval),
		orgChain: z.record(z.string(), OrgChain),
		/** Org-wide spend for the months before `asOf`, oldest first; the current month is rolled up. */
		spendHistory: z.array(z.object({ month: z.string().min(1), spend: Usd })),
	})
	.superRefine((p, ctx) => {
		const ids = (rows: { id: string }[]) => new Set(rows.map((r) => r.id));
		const managers = ids(p.managers);
		const employees = ids(p.employees);
		const datasets = ids(p.datasets);

		const problem = (path: (string | number)[], message: string) =>
			ctx.addIssue({ code: "custom", path, message });

		for (const [key, rows] of Object.entries({
			managers: p.managers,
			employees: p.employees,
			datasets: p.datasets,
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
	});

export type Manager = z.infer<typeof Manager>;
export type Employee = z.infer<typeof Employee>;
export type Dataset = z.infer<typeof Dataset>;
export type DatasetType = z.infer<typeof DatasetType>;
export type PartitionAges = z.infer<typeof PartitionAges>;
export type Approval = z.infer<typeof Approval>;
export type ApprovalType = z.infer<typeof ApprovalType>;
export type ApprovalStatus = z.infer<typeof ApprovalStatus>;
export type OrgChain = z.infer<typeof OrgChain>;
export type ReviewNote = z.infer<typeof ReviewNote>;
export type Portfolio = z.infer<typeof Portfolio>;
export type PortfolioInput = z.input<typeof Portfolio>;
