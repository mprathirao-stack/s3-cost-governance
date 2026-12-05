import { describe, expect, it } from "bun:test";
import { portfolio } from "./seed";
import { teamColor, teamIcon, teamKey } from "./teams";

describe("team marks", () => {
	it("makes a two-letter key from the team name", () => {
		expect(teamKey("Data Platform")).toBe("DP");
		expect(teamKey("ML Platform")).toBe("ML");
		expect(teamKey("Growth")).toBe("GR");
		expect(teamKey("Search Infra")).toBe("SI");
	});

	it("gives every team in the sample data its own key and colour", () => {
		const keys = new Set(portfolio.managers.map((m) => teamKey(m.team)));
		const colors = new Set(portfolio.managers.map((m) => teamColor(m.id)));
		expect(keys.size).toBe(portfolio.managers.length);
		expect(colors.size).toBe(portfolio.managers.length);
	});

	it("falls back to the first colour for an id with no number", () => {
		expect(teamColor("x")).toBe(teamColor("m1"));
	});

	it("has an icon, on disk, for every team in the sample data, and none for an unknown team", async () => {
		for (const m of portfolio.managers) {
			const url = teamIcon(m.id);
			expect(url, m.team).toBeDefined();
			expect(await Bun.file(`public${url}`).exists(), m.team).toBe(true);
		}
		expect(teamIcon("m99")).toBeUndefined();
	});
});
