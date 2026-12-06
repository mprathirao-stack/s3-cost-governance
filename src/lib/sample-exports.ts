import { toCsv } from "./csv";
import type { Dataset, Portfolio, StorageClass, UnownedPrefix } from "./model";

/**
 * Mock AWS exports for the demo company, built from the seed so an import reproduces the app's
 * numbers. Both follow AWS's published column names, trimmed to the columns this app reads:
 *
 * - a legacy Cost and Usage Report (CUR) with S3 split cost allocation turned on, which bills
 *   each prefix on its own line (resource id = the prefix's ARN, operation `S3Prefix`);
 * - an S3 Storage Lens metrics export (size and object count per prefix and storage class).
 *
 * Real CUR lines are daily; these are rolled up to the month, which the import treats the same.
 * Each file carries a few deliberate problems so the import has something to reject.
 */

export const CUR_FILE = "cur-2026-07.csv";
export const LENS_FILE = "storage-lens-2026-07.csv";

/** The example account id AWS uses in its own docs, so no real account appears. */
const ACCOUNT = "111122223333";
const REGION = "us-east-1";
const PERIOD = "2026-07-01T00:00:00Z";

/** S3's own names for the storage classes this app plans with. */
export const S3_CLASS: Record<StorageClass, string> = {
	Standard: "STANDARD",
	"Infrequent Access": "STANDARD_IA",
	"Glacier Instant Retrieval": "GLACIER_IR",
};

/** A catalogued path split into bucket and prefix: s3://b/raw/x/ → ["b", "raw/x/"]. */
const splitPath = (s3Path: string) => {
	const [bucket = "", ...rest] = s3Path.slice("s3://".length).split("/");
	return { bucket, prefix: rest.join("/") };
};

const money = (cents: number) => (cents / 100).toFixed(2);
const TIB = 1024 ** 4;

const CUR_HEADER = [
	"bill/BillingPeriodStartDate",
	"lineItem/UsageStartDate",
	"lineItem/LineItemType",
	"lineItem/ProductCode",
	"lineItem/UsageType",
	"lineItem/Operation",
	"lineItem/ResourceId",
	"lineItem/UsageAmount",
	"lineItem/UnblendedCost",
	"resourceTags/aws:s3:BucketName",
	"resourceTags/aws:s3:PrefixLevel1",
	"resourceTags/aws:s3:PrefixLevel2",
];

type CurLine = {
	type?: string;
	product?: string;
	usageType: string;
	operation: string;
	resourceId: string;
	amount: string;
	cost: string | number;
	bucket?: string;
	levels?: [string, string];
};

const curRow = (l: CurLine) => [
	PERIOD,
	PERIOD,
	l.type ?? "Usage",
	l.product ?? "AmazonS3",
	l.usageType,
	l.operation,
	l.resourceId,
	l.amount,
	l.cost,
	l.bucket ?? "",
	l.levels?.[0] ?? "",
	l.levels?.[1] ?? "",
];

/** Storage and request lines for one catalogued prefix (or whole bucket); they add up to its spend. */
const linesFor = (d: Dataset | UnownedPrefix): CurLine[] => {
	const { bucket, prefix } = splitPath(d.s3Path);
	const total = Math.round(d.spend * 100);
	const storage = Math.round(total * 0.9);
	const requests = total - storage;
	const gbMonths = (d.sizeTb * 1024).toFixed(1);
	if (!prefix) {
		// A whole bucket is billed on ordinary bucket lines, named by the bucket.
		return [
			{
				usageType: "TimedStorage-ByteHrs",
				operation: "StandardStorage",
				resourceId: bucket,
				amount: gbMonths,
				cost: money(storage),
			},
			{
				usageType: "Requests-Tier1",
				operation: "PutObject",
				resourceId: bucket,
				amount: String(requests * 20),
				cost: money(requests),
			},
		];
	}
	const path = prefix.replace(/\/$/, "");
	const [l1 = "", l2 = ""] = path.split("/");
	const shared = {
		operation: "S3Prefix",
		resourceId: `arn:aws:s3:${REGION}:${ACCOUNT}:prefix/${bucket}/${path}`,
		bucket,
		levels: [l1, l2] satisfies [string, string],
	};
	return [
		{ ...shared, usageType: "S3PrefixTimedStorage-ByteHrs", amount: gbMonths, cost: money(storage) },
		{ ...shared, usageType: "S3PrefixRequests", amount: String(requests * 20), cost: money(requests) },
	];
};

/** Lines the import should refuse or leave out, so the demo shows it never drops one silently. */
const problemLines: CurLine[] = [
	{
		// Usage at the bucket root that matches no prefix: AWS marks it "(unattributed)".
		usageType: "S3PrefixTimedStorage-ByteHrs",
		operation: "S3Prefix",
		resourceId: "halden-data",
		amount: "17920.0",
		cost: "412.37",
		bucket: "halden-data",
		levels: ["(unattributed)", ""],
	},
	{
		// A prefix nobody has catalogued.
		usageType: "S3PrefixTimedStorage-ByteHrs",
		operation: "S3Prefix",
		resourceId: `arn:aws:s3:${REGION}:${ACCOUNT}:prefix/halden-data/marketing/old-campaign-assets`,
		amount: "52224.0",
		cost: "1250.00",
		bucket: "halden-data",
		levels: ["marketing", "old-campaign-assets"],
	},
	{
		// A cost that isn't a number (a broken export or a hand edit).
		usageType: "S3PrefixRequests",
		operation: "S3Prefix",
		resourceId: `arn:aws:s3:${REGION}:${ACCOUNT}:prefix/halden-data/raw/clickstream`,
		amount: "0",
		cost: "n/a",
		bucket: "halden-data",
		levels: ["raw", "clickstream"],
	},
	// Not S3 usage: tax, a credit and another service, left out on purpose.
	{ type: "Tax", usageType: "", operation: "", resourceId: "", amount: "0", cost: "1873.20" },
	{ type: "Credit", usageType: "", operation: "", resourceId: "", amount: "0", cost: -500 },
	{
		product: "AmazonEC2",
		usageType: "USE1-BoxUsage:m7i.xlarge",
		operation: "RunInstances",
		resourceId: "i-0abc123def4567890",
		amount: "744",
		cost: "149.86",
	},
];

/** The mock Cost and Usage Report for the demo month. */
export const sampleCur = (p: Portfolio) =>
	toCsv(CUR_HEADER, [...[...p.datasets, ...p.unowned].flatMap(linesFor), ...problemLines].map(curRow));

const LENS_HEADER = [
	"version_number",
	"configuration_id",
	"report_date",
	"aws_account_number",
	"aws_region",
	"storage_class",
	"record_type",
	"record_value",
	"bucket_name",
	"metric_name",
	"metric_value",
	"int_access_tier",
];

type LensLine = { cls: string; type: string; value: string; bucket: string; metric: string; amount: string };

const lensRow = (l: LensLine) => [
	"V_1",
	"org-storage-lens",
	"2026-07-12",
	ACCOUNT,
	REGION,
	l.cls,
	l.type,
	l.value,
	l.bucket,
	l.metric,
	l.amount,
	"",
];

/** Size and object count for one catalogued prefix, or a BUCKET record for a whole bucket. */
const lensFor = (d: Dataset | UnownedPrefix): LensLine[] => {
	const { bucket, prefix } = splitPath(d.s3Path);
	const where = prefix
		? { type: "PREFIX", value: encodeURIComponent(prefix), bucket }
		: { type: "BUCKET", value: bucket, bucket };
	const cls = S3_CLASS[d.storageClass];
	return [
		{ ...where, cls, metric: "StorageBytes", amount: String(Math.round(d.sizeTb * TIB)) },
		{ ...where, cls, metric: "ObjectCount", amount: String(Math.round(d.sizeTb * 48_000)) },
	];
};

/** The mock Storage Lens metrics export for the same month. */
export const sampleLens = (p: Portfolio) => {
	const catalog = [...p.datasets, ...p.unowned];
	const bytes = Math.round(catalog.reduce((t, d) => t + d.sizeTb, 0) * TIB);
	const lines: LensLine[] = [
		// The account total: a roll-up of the rows below, so the import skips it.
		{
			cls: "STANDARD",
			type: "ACCOUNT",
			value: ACCOUNT,
			bucket: "",
			metric: "StorageBytes",
			amount: String(bytes),
		},
		...catalog.flatMap(lensFor),
		{
			cls: "STANDARD",
			type: "PREFIX",
			value: encodeURIComponent("marketing/old-campaign-assets/"),
			bucket: "halden-data",
			metric: "StorageBytes",
			amount: String(51 * TIB),
		},
		{
			cls: "STANDARD",
			type: "PREFIX",
			value: encodeURIComponent("raw/sensor-stream/"),
			bucket: "halden-data",
			metric: "StorageBytes",
			amount: "",
		},
	];
	return toCsv(LENS_HEADER, lines.map(lensRow));
};
