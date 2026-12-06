import { z } from "zod";
import { parseCsv, toCsv } from "./csv";
import { type Portfolio, StorageClass } from "./model";

/**
 * Importing AWS exports. Ownership comes from the app's catalog (dataset path → person → team):
 * the bill only says which bucket or prefix was charged. Every line ends up attributed, left out
 * on purpose (not S3 usage) or rejected with a reason; none is dropped silently. Money is counted
 * in whole cents so the totals reconcile exactly.
 */

/** A line the import couldn't use. `cents` is null when the amount itself was the problem. */
export type ImportProblem = { line: number; resource: string; cents: number | null; reason: string };

/** The rows of a CSV as records keyed by header, after checking the header has `columns`. */
const records = <S extends z.ZodObject>(text: string, schema: S, what: string) => {
	const [header, ...rows] = parseCsv(text);
	if (!header) throw new Error("The file is empty.");
	const missing = Object.keys(schema.shape).filter((c) => !header.includes(c));
	if (missing.length > 0)
		throw new Error(
			`This doesn't look like ${what}: it's missing the ${missing.join(", ")} column${missing.length > 1 ? "s" : ""}.`,
		);
	// Line 1 is the header, so the first row is line 2.
	return rows.map((cells, i) => ({
		line: i + 2,
		row: schema.parse(Object.fromEntries(header.map((h, j) => [h, cells[j] ?? ""]))),
	}));
};

/** Whole cents from a CSV amount, or null when it isn't a number. */
const toCents = (text: string) => {
	const n = Number(text.trim());
	return text.trim() === "" || !Number.isFinite(n) ? null : Math.round(n * 100);
};

/**
 * The s3:// path a CUR resource id points at: a prefix ARN (S3 split cost allocation) or a bucket
 * name. Null when it's neither.
 */
export const pathFromResourceId = (id: string) => {
	const arn = /^arn:aws:s3:[^:]*:[^:]*:prefix\/(.+?)\/?$/.exec(id);
	if (arn?.[1]) return `s3://${arn[1]}/`;
	// S3 bucket names: 3–63 lowercase letters, digits, dots and hyphens.
	if (/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(id)) return `s3://${id}/`;
	return null;
};

const catalog = (p: Portfolio) => [...p.datasets, ...p.unowned];

/** The catalogued dataset or unowned prefix holding a path: the longest catalogued path wins. */
const catalogMatch = (p: Portfolio, path: string) =>
	catalog(p)
		.filter((d) => path.startsWith(d.s3Path))
		.sort((a, b) => b.s3Path.length - a.s3Path.length)[0];

const CurRow = z.object({
	"lineItem/LineItemType": z.string(),
	"lineItem/ProductCode": z.string(),
	"lineItem/ResourceId": z.string(),
	"lineItem/UnblendedCost": z.string(),
	"resourceTags/aws:s3:PrefixLevel1": z.string(),
});

export type CurImport = {
	/** Lines read, not counting the header. */
	lines: number;
	/** Every amount in the file that is a number, in cents. */
	totalCents: number;
	/** Cents per dataset or unowned prefix id. */
	attributed: Record<string, number>;
	/** Not S3 usage (tax, credits, other services): left out on purpose. */
	excluded: ImportProblem[];
	rejected: ImportProblem[];
};

/** Read a Cost and Usage Report (legacy CSV) and charge each S3 line to a catalogued dataset. */
export const importCur = (p: Portfolio, text: string): CurImport => {
	const result: CurImport = { lines: 0, totalCents: 0, attributed: {}, excluded: [], rejected: [] };
	for (const { line, row } of records(text, CurRow, "a Cost and Usage Report")) {
		result.lines++;
		const resource = row["lineItem/ResourceId"];
		const cents = toCents(row["lineItem/UnblendedCost"]);
		const problem = (reason: string) => ({ line, resource, cents, reason });
		if (cents !== null) result.totalCents += cents;

		const product = row["lineItem/ProductCode"];
		const type = row["lineItem/LineItemType"];
		if (product !== "AmazonS3") {
			result.excluded.push(problem(`${product || "No product"}, not S3`));
			continue;
		}
		if (type !== "Usage") {
			result.excluded.push(problem(`${type || "Untyped"} line, not S3 usage`));
			continue;
		}
		if (cents === null) {
			result.rejected.push(problem(`The cost "${row["lineItem/UnblendedCost"]}" isn't a number`));
			continue;
		}
		if (row["resourceTags/aws:s3:PrefixLevel1"] === "(unattributed)") {
			result.rejected.push(
				problem("Usage at the bucket root that AWS couldn't tie to a prefix (unattributed)"),
			);
			continue;
		}
		const path = pathFromResourceId(resource);
		if (!path) {
			result.rejected.push(problem(`No S3 bucket or prefix in the resource id "${resource}"`));
			continue;
		}
		const match = catalogMatch(p, path);
		if (!match) {
			result.rejected.push(problem(`${path} isn't in the catalog: add it, or it can't be charged to anyone`));
			continue;
		}
		result.attributed[match.id] = (result.attributed[match.id] ?? 0) + cents;
	}
	return result;
};

const LensRow = z.object({
	storage_class: z.string(),
	record_type: z.string(),
	record_value: z.string(),
	bucket_name: z.string(),
	metric_name: z.string(),
	metric_value: z.string(),
});

/** S3's own names for the storage classes this app plans with. */
export const S3_CLASS: Record<StorageClass, string> = {
	Standard: "STANDARD",
	"Infrequent Access": "STANDARD_IA",
	"Glacier Instant Retrieval": "GLACIER_IR",
};

const CLASS_FROM_S3 = new Map(StorageClass.options.map((c) => [S3_CLASS[c], c]));

export type LensImport = {
	lines: number;
	/** Size and main storage class per dataset or unowned prefix id. */
	sizes: Record<string, { sizeTb: number; storageClass: StorageClass }>;
	/** Rows that are fine but not per-prefix (the account roll-up). */
	skipped: ImportProblem[];
	rejected: ImportProblem[];
	/** Rows for metrics this app doesn't use yet (object counts, requests). */
	otherMetrics: number;
};

const TIB = 1024 ** 4;

/**
 * Read a Storage Lens metrics export: total bytes per catalogued prefix (or whole bucket), and the
 * storage class holding most of them. Storage Lens has no "last accessed" date, so that stays in
 * the catalog. Only exact catalog paths count, so a deeper prefix is never counted twice.
 */
export const importLens = (p: Portfolio, text: string): LensImport => {
	const result: LensImport = { lines: 0, sizes: {}, skipped: [], rejected: [], otherMetrics: 0 };
	const bytes = new Map<string, Map<StorageClass, number>>();
	for (const { line, row } of records(text, LensRow, "a Storage Lens export")) {
		result.lines++;
		const type = row.record_type;
		const path =
			type === "PREFIX"
				? `s3://${row.bucket_name}/${decodeURIComponent(row.record_value).replace(/\/?$/, "/")}`
				: `s3://${row.bucket_name || row.record_value}/`;
		const problem = (reason: string) => ({ line, resource: path, cents: null, reason });
		if (type !== "PREFIX" && type !== "BUCKET") {
			result.skipped.push(
				problem(
					type === "ACCOUNT"
						? "Account total: a roll-up of the rows below"
						: `${type} record, not a bucket or prefix`,
				),
			);
			continue;
		}
		if (row.metric_name !== "StorageBytes") {
			result.otherMetrics++;
			continue;
		}
		const value = Number(row.metric_value.trim());
		if (row.metric_value.trim() === "" || !Number.isFinite(value) || value < 0) {
			result.rejected.push(problem(`The value "${row.metric_value}" isn't a number`));
			continue;
		}
		const cls = CLASS_FROM_S3.get(row.storage_class);
		if (!cls) {
			result.rejected.push(
				problem(
					`Storage class ${row.storage_class} isn't one this app plans with (${[...CLASS_FROM_S3.keys()].join(", ")})`,
				),
			);
			continue;
		}
		const match = catalog(p).find((d) => d.s3Path === path);
		if (!match) {
			result.rejected.push(problem(`${path} isn't in the catalog`));
			continue;
		}
		const byClass = bytes.get(match.id) ?? new Map<StorageClass, number>();
		byClass.set(cls, (byClass.get(cls) ?? 0) + value);
		bytes.set(match.id, byClass);
	}
	for (const [id, byClass] of bytes) {
		const total = [...byClass.values()].reduce((t, b) => t + b, 0);
		const [main] = [...byClass].sort((a, b) => b[1] - a[1]);
		if (main) result.sizes[id] = { sizeTb: Math.round((total / TIB) * 100) / 100, storageClass: main[0] };
	}
	return result;
};

/**
 * The portfolio as the two exports describe it: this month's spend from the bill (nothing billed
 * means nothing spent), and size and storage class from Storage Lens where it has a row. Owners,
 * budgets, last-access ages and history stay as the catalog has them.
 */
export const applyImport = (p: Portfolio, cur: CurImport, lens: LensImport): Portfolio => {
	const update = <T extends { id: string; spend: number; sizeTb: number; storageClass: StorageClass }>(
		d: T,
	): T => ({
		...d,
		spend: (cur.attributed[d.id] ?? 0) / 100,
		...lens.sizes[d.id],
	});
	return { ...p, datasets: p.datasets.map(update), unowned: p.unowned.map(update) };
};

/** Every rejected line from both files, as a CSV someone can fix the sources from. */
export const problemsCsv = (cur: CurImport, lens: LensImport) =>
	toCsv(
		["file", "line", "resource", "amount_usd", "reason"],
		[
			...cur.rejected.map((r) => ["Cost and Usage Report", r] as const),
			...lens.rejected.map((r) => ["Storage Lens", r] as const),
		].map(([file, r]) => [file, r.line, r.resource, r.cents === null ? "" : r.cents / 100, r.reason]),
	);
