import { describe, expect, it } from "bun:test";
import { applyImport, importCur, importLens, pathFromResourceId, problemsCsv } from "./aws-import";
import { getDataset, orgSpend, orgSummary, tieringPlan } from "./rules";
import { sampleCur, sampleLens } from "./sample-exports";
import { portfolio as p } from "./seed";

const HEADER = sampleCur(p).split("\r\n")[0]?.split(",") ?? [];

/**
 * A tiny bill: one row per call, the columns that matter filled in, the rest blank. Cells are
 * joined as they are (no formula guard), the way AWS writes them.
 */
const bill = (...lines: Record<string, string>[]) =>
	[
		HEADER,
		...lines.map((l) =>
			HEADER.map(
				(h) => l[h] ?? { "lineItem/LineItemType": "Usage", "lineItem/ProductCode": "AmazonS3" }[h] ?? "",
			),
		),
	]
		.map((row) => `${row.join(",")}\r\n`)
		.join("");

const prefixLine = (path: string, cost: string) => ({
	"lineItem/ResourceId": `arn:aws:s3:us-east-1:111122223333:prefix/${path}`,
	"lineItem/UnblendedCost": cost,
});

describe("pathFromResourceId", () => {
	it("turns a prefix ARN or a bucket name into an s3:// path", () => {
		expect(pathFromResourceId("arn:aws:s3:us-east-1:111122223333:prefix/halden-data/raw/clickstream")).toBe(
			"s3://halden-data/raw/clickstream/",
		);
		expect(pathFromResourceId("halden-scratch")).toBe("s3://halden-scratch/");
	});

	it("gives null for anything else", () => {
		expect(pathFromResourceId("")).toBeNull();
		expect(pathFromResourceId("Not a bucket!")).toBeNull();
		expect(pathFromResourceId("arn:aws:ec2:us-east-1:1:instance/i-1")).toBeNull();
	});
});

describe("importCur", () => {
	it("attributes a prefix's lines to its dataset, in cents", () => {
		const r = importCur(
			p,
			bill(
				prefixLine("halden-data/raw/clickstream", "100.10"),
				prefixLine("halden-data/raw/clickstream", "0.05"),
			),
		);
		expect(r.attributed).toEqual({ d1: 10015 });
		expect(r.rejected).toEqual([]);
	});

	it("gives a deeper path to the catalogued dataset that contains it", () => {
		const r = importCur(p, bill(prefixLine("halden-data/raw/clickstream/dt=2026-07-01", "5")));
		expect(r.attributed).toEqual({ d1: 500 });
	});

	it("counts unowned prefixes under their own id, so they stay unowned", () => {
		const r = importCur(p, bill({ "lineItem/ResourceId": "halden-scratch", "lineItem/UnblendedCost": "3" }));
		expect(r.attributed).toEqual({ u4: 300 });
	});

	it("rejects, with a reason and the file's line number, every line it can't attribute", () => {
		const r = importCur(
			p,
			bill(
				prefixLine("halden-data/marketing/old", "12.50"),
				{ ...prefixLine("halden-data/raw/clickstream", "n/a") },
				{ ...prefixLine("halden-data/raw/clickstream", "") },
				{
					"lineItem/ResourceId": "halden-data",
					"resourceTags/aws:s3:PrefixLevel1": "(unattributed)",
					"lineItem/UnblendedCost": "4",
				},
				{ "lineItem/ResourceId": "", "lineItem/UnblendedCost": "1" },
			),
		);
		expect(r.attributed).toEqual({});
		expect(r.rejected.map((x) => [x.line, x.cents, x.reason])).toEqual([
			[
				2,
				1250,
				"s3://halden-data/marketing/old/ isn't in the catalog: add it, or it can't be charged to anyone",
			],
			[3, null, 'The cost "n/a" isn\'t a number'],
			[4, null, 'The cost "" isn\'t a number'],
			[5, 400, "Usage at the bucket root that AWS couldn't tie to a prefix (unattributed)"],
			[6, 100, 'No S3 bucket or prefix in the resource id ""'],
		]);
	});

	it("leaves out tax, credits and other services on purpose, and says why", () => {
		const r = importCur(
			p,
			bill(
				{ "lineItem/LineItemType": "Tax", "lineItem/UnblendedCost": "10" },
				{ "lineItem/LineItemType": "Credit", "lineItem/UnblendedCost": "-5" },
				{ "lineItem/ProductCode": "AmazonEC2", "lineItem/UnblendedCost": "7" },
			),
		);
		expect(r.excluded.map((x) => [x.cents, x.reason])).toEqual([
			[1000, "Tax line, not S3 usage"],
			[-500, "Credit line, not S3 usage"],
			[700, "AmazonEC2, not S3"],
		]);
	});

	it("refuses a file that isn't a Cost and Usage Report, naming the missing columns", () => {
		expect(() => importCur(p, "a,b\r\n1,2\r\n")).toThrow(
			"This doesn't look like a Cost and Usage Report: it's missing the lineItem/LineItemType, lineItem/ProductCode",
		);
		expect(() => importCur(p, "")).toThrow("The file is empty");
	});

	it("reconciles the mock bill to the cent: total = attributed + left out + rejected", () => {
		const r = importCur(p, sampleCur(p));
		const sum = (xs: number[]) => xs.reduce((t, x) => t + x, 0);
		const attributed = sum(Object.values(r.attributed));
		expect(attributed).toBe(Math.round(orgSpend(p) * 100));
		expect(r.totalCents).toBe(
			attributed + sum(r.excluded.map((x) => x.cents ?? 0)) + sum(r.rejected.map((x) => x.cents ?? 0)),
		);
		expect(r.rejected).toHaveLength(3);
		expect(r.excluded).toHaveLength(3);
		expect(r.lines).toBe(Object.keys(r.attributed).length * 2 + 6);
	});
});

describe("importLens", () => {
	const lens = sampleLens(p);

	it("sets each catalogued dataset's size (binary TB) and storage class", () => {
		const r = importLens(p, lens);
		expect(r.sizes.d1).toEqual({ sizeTb: 42.1, storageClass: "Standard" });
		expect(r.sizes.u4).toEqual({ sizeTb: 4.6, storageClass: "Standard" });
		expect(Object.keys(r.sizes)).toHaveLength(p.datasets.length + p.unowned.length);
	});

	it("skips the account roll-up, and rejects an uncatalogued prefix and an empty value", () => {
		const r = importLens(p, lens);
		expect(r.skipped.map((x) => x.reason)).toEqual(["Account total: a roll-up of the rows below"]);
		expect(r.rejected.map((x) => x.reason)).toEqual([
			"s3://halden-data/marketing/old-campaign-assets/ isn't in the catalog",
			'The value "" isn\'t a number',
		]);
	});

	it("takes the class holding the most bytes when a prefix spans classes", () => {
		const extra = lens.replace(
			/(\r\n)$/,
			`\r\nV_1,org-storage-lens,2026-07-12,111122223333,us-east-1,GLACIER_IR,PREFIX,raw%2Fclickstream%2F,halden-data,StorageBytes,${50 * 1024 ** 4},\r\n`,
		);
		expect(importLens(p, extra).sizes.d1).toEqual({
			sizeTb: 92.1,
			storageClass: "Glacier Instant Retrieval",
		});
	});

	it("rejects a storage class this app doesn't plan with", () => {
		const odd = lens.replace(
			"STANDARD,PREFIX,raw%2Fclickstream%2F,halden-data,StorageBytes",
			"DEEP_ARCHIVE,PREFIX,raw%2Fclickstream%2F,halden-data,StorageBytes",
		);
		expect(importLens(p, odd).rejected[0]?.reason).toBe(
			"Storage class DEEP_ARCHIVE isn't one this app plans with (STANDARD, STANDARD_IA, GLACIER_IR)",
		);
	});

	it("refuses a file that isn't a Storage Lens export", () => {
		expect(() => importLens(p, sampleCur(p))).toThrow("This doesn't look like a Storage Lens export");
	});
});

describe("applyImport", () => {
	it("rebuilds the app's numbers from the two mock files", () => {
		const imported = applyImport(p, importCur(p, sampleCur(p)), importLens(p, sampleLens(p)));
		const shape = (x: typeof p) =>
			[...x.datasets, ...x.unowned].map((d) => [d.id, d.spend, d.sizeTb, d.storageClass]);
		expect(shape(imported)).toEqual(shape(p));
		expect(orgSummary(imported, imported.approvals)).toEqual(orgSummary(p, p.approvals));
	});

	it("changes a dataset's tiering flag when its Storage Lens row changes", () => {
		const d = p.datasets.find(
			(x) =>
				!p.partitions[x.id] &&
				x.storageClass === "Standard" &&
				x.lastAccessedDays >= p.policy.glacierAfterDays,
		);
		if (!d) throw new Error("the seed needs an old Standard dataset with no partition ages");
		const cur = importCur(p, sampleCur(p));
		expect(
			tieringPlan(applyImport(p, cur, importLens(p, sampleLens(p))), getDataset(p, d.id)),
		).not.toBeNull();

		const prefix = encodeURIComponent(d.s3Path.replace("s3://halden-data/", ""));
		const moved = sampleLens(p).replaceAll(`STANDARD,PREFIX,${prefix},`, `GLACIER_IR,PREFIX,${prefix},`);
		const after = applyImport(p, cur, importLens(p, moved));
		expect(getDataset(after, d.id).storageClass).toBe("Glacier Instant Retrieval");
		expect(tieringPlan(after, getDataset(after, d.id))).toBeNull();
	});

	it("charges nothing to a dataset the bill doesn't mention, and keeps its catalog size without a Storage Lens row", () => {
		const empty = { lines: 0, totalCents: 0, attributed: {}, excluded: [], rejected: [] };
		const noLens = { lines: 0, sizes: {}, skipped: [], rejected: [], otherMetrics: 0 };
		const after = applyImport(p, empty, noLens);
		expect(getDataset(after, "d1").spend).toBe(0);
		expect(getDataset(after, "d1").sizeTb).toBe(42.1);
	});
});

describe("problemsCsv", () => {
	it("lists every rejected line from both files with its reason, amounts as plain numbers", () => {
		const csv = problemsCsv(importCur(p, sampleCur(p)), importLens(p, sampleLens(p)));
		const lines = csv.trimEnd().split("\r\n");
		expect(lines[0]).toBe("file,line,resource,amount_usd,reason");
		expect(lines).toHaveLength(1 + 3 + 2);
		expect(lines[1]).toMatch(/^Cost and Usage Report,\d+,halden-data,412\.37,Usage at the bucket root/);
		expect(lines.at(-1)).toMatch(
			/^Storage Lens,\d+,s3:\/\/halden-data\/raw\/sensor-stream\/,,"The value """" isn't a number"$/,
		);
	});
});
