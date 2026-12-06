import { describe, expect, it } from "bun:test";
import { importCur, pathFromResourceId } from "./aws-import";
import { orgSpend } from "./rules";
import { sampleCur } from "./sample-exports";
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
