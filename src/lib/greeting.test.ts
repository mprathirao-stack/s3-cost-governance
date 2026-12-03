import { describe, expect, it } from "bun:test";
import { GreetingInput, greet } from "./greeting";

describe("greet", () => {
	it("says hello", () => {
		expect(greet("Lolo")).toBe("Hello, Lolo!");
	});

	it("trims spaces", () => {
		expect(greet("  Chikki ")).toBe("Hello, Chikki!");
	});

	it("rejects an empty name", () => {
		expect(() => greet("   ")).toThrow();
		expect(GreetingInput.safeParse({ name: "" }).success).toBe(false);
	});
});
