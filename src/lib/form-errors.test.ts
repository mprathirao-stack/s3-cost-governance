import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { errorText } from "./form-errors";

describe("errorText", () => {
	it("reads a zod issue's message", () => {
		const r = z.string().min(3, "Too short.").safeParse("a");
		expect(errorText(r.success ? [] : r.error.issues)).toBe("Too short.");
	});

	it("reads a plain string, and skips empty or unknown entries", () => {
		expect(errorText([undefined, "", 4, "Pick who owns it."])).toBe("Pick who owns it.");
	});

	it("is undefined when there's no error", () => {
		expect(errorText([])).toBeUndefined();
	});
});
