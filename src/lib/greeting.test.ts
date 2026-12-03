import { describe, expect, it } from "bun:test";
import { GreetingInput, greet } from "./greeting";

describe("greet", () => {
	it("says hello", () => {
		expect(greet("Ada")).toBe("Hello, Ada!");
	});

	it("trims spaces", () => {
		expect(greet("  Rex ")).toBe("Hello, Rex!");
	});

	it("rejects an empty name", () => {
		expect(() => greet("   ")).toThrow();
		expect(GreetingInput.safeParse({ name: "" }).success).toBe(false);
	});
});
