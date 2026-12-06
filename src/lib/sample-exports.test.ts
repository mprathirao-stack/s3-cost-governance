import { describe, expect, it } from "bun:test";
import { orgSpend } from "./rules";
import { CUR_FILE, LENS_FILE, sampleCur, sampleLens } from "./sample-exports";
import { portfolio as p } from "./seed";

/** Split a generated file into header + rows of named cells (the generator never quotes cells). */
const rows = (csv: string) => {
	const [header = "", ...lines] = csv.trimEnd().split("\r\n");
	const names = header.split(",");
	return lines.map((l) => Object.fromEntries(l.split(",").map((v, i) => [names[i], v])));
};

describe("the mock Cost and Usage Report", () => {
	const cur = rows(sampleCur(p));
	const catalogPaths = [...p.datasets, ...p.unowned].map((d) => d.s3Path);

	it("uses the legacy CUR column names", () => {
		expect(sampleCur(p).split("\r\n")[0]).toBe(
			"bill/BillingPeriodStartDate,lineItem/UsageStartDate,lineItem/LineItemType,lineItem/ProductCode,lineItem/UsageType,lineItem/Operation,lineItem/ResourceId,lineItem/UsageAmount,lineItem/UnblendedCost,resourceTags/aws:s3:BucketName,resourceTags/aws:s3:PrefixLevel1,resourceTags/aws:s3:PrefixLevel2",
		);
	});

	it("bills every catalogued prefix, adding up to the app's monthly spend to the cent", () => {
		const good = cur.filter(
			(r) =>
				r["lineItem/LineItemType"] === "Usage" &&
				r["lineItem/ProductCode"] === "AmazonS3" &&
				r["resourceTags/aws:s3:PrefixLevel1"] !== "(unattributed)" &&
				!r["lineItem/ResourceId"]?.includes("old-campaign-assets") &&
				Number.isFinite(Number(r["lineItem/UnblendedCost"])),
		);
		const cents = good.reduce((t, r) => t + Math.round(Number(r["lineItem/UnblendedCost"]) * 100), 0);
		expect(cents).toBe(Math.round(orgSpend(p) * 100));
		for (const path of catalogPaths) {
			const [bucket = "", ...prefix] = path.slice("s3://".length).split("/");
			const id = prefix.join("/").replace(/\/$/, "");
			expect(good.some((r) => r["lineItem/ResourceId"]?.endsWith(id ? `${bucket}/${id}` : bucket))).toBe(
				true,
			);
		}
	});

	it("has deliberate problems for the import to catch", () => {
		const unattributed = cur.filter((r) => r["resourceTags/aws:s3:PrefixLevel1"] === "(unattributed)");
		expect(unattributed).toHaveLength(1);
		expect(cur.some((r) => r["lineItem/ResourceId"]?.includes("old-campaign-assets"))).toBe(true);
		expect(cur.some((r) => !Number.isFinite(Number(r["lineItem/UnblendedCost"])))).toBe(true);
		expect(cur.some((r) => r["lineItem/LineItemType"] === "Tax")).toBe(true);
		expect(cur.some((r) => r["lineItem/LineItemType"] === "Credit")).toBe(true);
		expect(cur.some((r) => r["lineItem/ProductCode"] !== "AmazonS3")).toBe(true);
	});
});

describe("the mock Storage Lens export", () => {
	const lens = rows(sampleLens(p));

	it("uses the Storage Lens export columns", () => {
		expect(sampleLens(p).split("\r\n")[0]).toBe(
			"version_number,configuration_id,report_date,aws_account_number,aws_region,storage_class,record_type,record_value,bucket_name,metric_name,metric_value,int_access_tier",
		);
	});

	it("reports each prefix's size in bytes (binary TB) and its storage class", () => {
		const clickstream = lens.find(
			(r) => r.record_value === "raw%2Fclickstream%2F" && r.metric_name === "StorageBytes",
		);
		expect(clickstream?.record_type).toBe("PREFIX");
		expect(clickstream?.storage_class).toBe("STANDARD");
		expect(Number(clickstream?.metric_value) / 1024 ** 4).toBeCloseTo(42.1, 6);
		const scratch = lens.find((r) => r.bucket_name === "halden-scratch" && r.metric_name === "StorageBytes");
		expect(scratch?.record_type).toBe("BUCKET");
		const ia = lens.filter((r) => r.storage_class === "STANDARD_IA" && r.metric_name === "StorageBytes");
		expect(ia).toHaveLength(p.datasets.filter((d) => d.storageClass === "Infrequent Access").length);
	});

	it("has an account total to skip and two rows to reject", () => {
		expect(lens.some((r) => r.record_type === "ACCOUNT")).toBe(true);
		expect(lens.some((r) => r.record_value.includes("old-campaign-assets"))).toBe(true);
		expect(lens.some((r) => r.metric_value === "" || !Number.isFinite(Number(r.metric_value)))).toBe(true);
	});
});

describe("the files visitors download", () => {
	it("are exactly what the generator makes (run `bun run samples` after changing the seed)", async () => {
		expect(await Bun.file(`public/sample/${CUR_FILE}`).text()).toBe(sampleCur(p));
		expect(await Bun.file(`public/sample/${LENS_FILE}`).text()).toBe(sampleLens(p));
	});
});
