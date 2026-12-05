import { describe, expect, it } from "bun:test";
import { Portfolio } from "./model";
import { portfolio, rawPortfolio } from "./seed";

describe("the synthetic data", () => {
	it("parses against the model", () => {
		expect(portfolio.managers.length).toBe(6);
		expect(portfolio.employees.length).toBe(16);
		expect(portfolio.datasets.length).toBe(34);
	});

	it("has an org chain for every manager", () => {
		for (const m of portfolio.managers) {
			expect(portfolio.orgChain[m.id]).toBeDefined();
		}
	});
});

/** Row `i` of a list, or a loud failure: keeps the tests honest under strict index checks. */
const at = <T>(rows: T[], i: number): T => {
	const row = rows[i];
	if (row === undefined) throw new Error(`no row ${i}`);
	return row;
};

describe("the model rejects bad data", () => {
	const copy = () => structuredClone(rawPortfolio);

	it("rejects last-month spend that doesn't add up to last month's bill", () => {
		const bad = copy();
		at(bad.datasets, 0).lastMonthSpend = 1;
		expect(() => Portfolio.parse(bad)).toThrow("last-month spend adds up to");
	});

	it("rejects a decided request with no decision on record", () => {
		const bad = copy();
		const decided = bad.approvals.find((a) => a.status === "approved");
		if (!decided) throw new Error("seed has no approved request");
		decided.decisions = [];
		expect(() => Portfolio.parse(bad)).toThrow("no decision recorded");
	});

	it("rejects a policy where Glacier starts before Infrequent Access", () => {
		const bad = copy();
		bad.policy.glacierAfterDays = 60;
		expect(() => Portfolio.parse(bad)).toThrow("Glacier must start later");
	});

	it("rejects a negative spend", () => {
		const bad = copy();
		bad.datasets[0] = { ...at(bad.datasets, 0), spend: -1 };
		expect(Portfolio.safeParse(bad).success).toBe(false);
	});

	it("rejects a dataset owned by someone who doesn't exist", () => {
		const bad = copy();
		bad.datasets[0] = { ...at(bad.datasets, 0), employeeId: "e999" };
		const result = Portfolio.safeParse(bad);
		expect(result.success).toBe(false);
		expect(JSON.stringify(result.error?.issues)).toContain("e999");
	});

	it("rejects an employee whose manager doesn't exist", () => {
		const bad = copy();
		bad.employees[0] = { ...at(bad.employees, 0), managerId: "m999" };
		expect(Portfolio.safeParse(bad).success).toBe(false);
	});

	it("rejects an approval for a dataset that doesn't exist", () => {
		const bad = copy();
		bad.approvals[0] = { ...at(bad.approvals, 0), datasetId: "d999" };
		expect(Portfolio.safeParse(bad).success).toBe(false);
	});

	it("rejects partition data for a dataset that doesn't exist", () => {
		const bad = copy();
		const d1 = bad.partitions.d1;
		if (!d1) throw new Error("seed has no partitions for d1");
		bad.partitions.d999 = d1;
		expect(Portfolio.safeParse(bad).success).toBe(false);
	});

	it("rejects a manager with no org chain", () => {
		const bad = copy();
		delete bad.orgChain.m1;
		expect(Portfolio.safeParse(bad).success).toBe(false);
	});

	it("rejects a duplicate id", () => {
		const bad = copy();
		bad.datasets[1] = { ...at(bad.datasets, 1), id: at(bad.datasets, 0).id };
		expect(Portfolio.safeParse(bad).success).toBe(false);
	});

	it("rejects a retention of zero days", () => {
		const bad = copy();
		bad.datasets[0] = { ...at(bad.datasets, 0), currentRetentionDays: 0 };
		expect(Portfolio.safeParse(bad).success).toBe(false);
	});
});
