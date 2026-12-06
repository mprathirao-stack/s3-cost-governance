import { z } from "zod";
import { parseCsv } from "./csv";
import type { Portfolio } from "./model";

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

/** The catalogued dataset or unowned prefix holding a path: the longest catalogued path wins. */
const catalogMatch = (p: Portfolio, path: string) =>
	[...p.datasets, ...p.unowned]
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
