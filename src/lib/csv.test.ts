import { describe, expect, it } from "bun:test";
import { approvalsCsv, parseCsv, toCsv } from "./csv";
import { portfolio as p } from "./seed";

describe("toCsv", () => {
	it("joins a header and rows with commas and CRLF line ends", () => {
		expect(toCsv(["a", "b"], [[1, "x"]])).toBe("a,b\r\n1,x\r\n");
	});

	it("quotes cells with commas, quotes or line breaks, doubling inner quotes", () => {
		expect(toCsv(["v"], [["a,b"], ['say "hi"'], ["two\nlines"]])).toBe(
			'v\r\n"a,b"\r\n"say ""hi"""\r\n"two\nlines"\r\n',
		);
	});

	it("defuses text a spreadsheet would run as a formula, but keeps real numbers", () => {
		expect(toCsv(["v"], [["=SUM(A1)"], ["+1"], ["@x"], [-5]])).toBe("v\r\n'=SUM(A1)\r\n'+1\r\n'@x\r\n-5\r\n");
	});
});

describe("approvalsCsv", () => {
	it("has one row per request, with owner, team and the savings as a plain number", () => {
		const lines = approvalsCsv(p, p.approvals).trimEnd().split("\r\n");
		expect(lines).toHaveLength(p.approvals.length + 1);
		expect(lines[0]).toBe(
			"request_id,dataset,s3_path,owner,manager,team,type,proposed_change,estimated_monthly_savings_usd,status,raised,decisions",
		);
		const ar8 = lines.find((l) => l.startsWith("ar8,"));
		expect(ar8).toContain(",Partition deletion,");
		expect(ar8).toContain(",pending,");
	});

	it("puts the audit trail in the decisions column", () => {
		const ar5 = approvalsCsv(
			p,
			p.approvals.filter((a) => a.id === "ar5"),
		);
		expect(ar5).toContain(
			"2026-06-17 Renee Castellanos (Manager) rejected: Security needs a year of search logs",
		);
	});

	it("exports only the rows it is given (the filtered queue)", () => {
		expect(approvalsCsv(p, []).trimEnd().split("\r\n")).toHaveLength(1);
	});
});

describe("parseCsv", () => {
	it("reads rows and cells, CRLF or LF, ignoring the final line break", () => {
		expect(parseCsv("a,b\r\n1,2\r\n")).toEqual([
			["a", "b"],
			["1", "2"],
		]);
		expect(parseCsv("a,b\n1,2")).toEqual([
			["a", "b"],
			["1", "2"],
		]);
	});

	it("reads quoted cells with commas, doubled quotes and line breaks", () => {
		expect(parseCsv('v,w\r\n"a,b","say ""hi"""\r\n"two\nlines",x\r\n')).toEqual([
			["v", "w"],
			["a,b", 'say "hi"'],
			["two\nlines", "x"],
		]);
	});

	it("keeps empty cells, and reads back what toCsv writes", () => {
		expect(parseCsv("a,,c\r\n")).toEqual([["a", "", "c"]]);
		const rows = [
			["x", "1,5", 'q"'],
			["", "y", "z"],
		];
		expect(parseCsv(toCsv(["h1", "h2", "h3"], rows))).toEqual([["h1", "h2", "h3"], ...rows]);
	});

	it("skips blank lines and strips a byte-order mark", () => {
		expect(parseCsv("﻿a\r\n\r\nb\r\n")).toEqual([["a"], ["b"]]);
	});

	it("refuses a quote that is never closed", () => {
		expect(() => parseCsv('a,"b\r\n')).toThrow("never closed");
	});
});
