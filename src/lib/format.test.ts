import { describe, expect, it } from "bun:test";
import { daysAgo, percent, signedUsd, tb, usd, usdCents } from "./format";

describe("format", () => {
	it("rounds dollars and adds separators", () => {
		expect(usd(12345.6)).toBe("$12,346");
		expect(usd(0)).toBe("$0");
	});

	it("keeps the sign of a negative amount", () => {
		expect(usd(-300)).toBe("-$300");
		expect(signedUsd(-300)).toBe("-$300");
		expect(signedUsd(1200)).toBe("+$1,200");
		expect(signedUsd(0)).toBe("$0");
	});

	it("shows terabytes with one decimal at most", () => {
		expect(tb(42.14)).toBe("42.1 TB");
		expect(tb(30)).toBe("30 TB");
	});

	it("says Today, Yesterday, or the number of days", () => {
		expect(daysAgo(0)).toBe("Today");
		expect(daysAgo(1)).toBe("Yesterday");
		expect(daysAgo(92)).toBe("92 days ago");
	});

	it("rounds percentages", () => {
		expect(percent(0.415)).toBe("42%");
	});
});

describe("usdCents", () => {
	it("shows dollars and cents with separators, keeping the sign", () => {
		expect(usdCents(41237)).toBe("$412.37");
		expect(usdCents(73005600)).toBe("$730,056.00");
		expect(usdCents(-50000)).toBe("-$500.00");
		expect(usdCents(5)).toBe("$0.05");
	});
});
