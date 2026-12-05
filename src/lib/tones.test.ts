import { describe, expect, it } from "bun:test";
import { approvalLabel, budgetLabel, initials, reviewLabel } from "./tones";

describe("labels", () => {
	it("names every status in words", () => {
		expect(budgetLabel(true).label).toBe("Over budget");
		expect(reviewLabel(false).label).toBe("Reviewed");
		expect(approvalLabel("pending")).toEqual({ tone: "warning", label: "Pending" });
	});

	it("makes initials from one or more names", () => {
		expect(initials("Renee Castellanos")).toBe("RC");
		expect(initials("Maya")).toBe("M");
		expect(initials("  Shruti   Bharadwaj ")).toBe("SB");
	});
});
