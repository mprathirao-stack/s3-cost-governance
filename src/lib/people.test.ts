import { describe, expect, it } from "bun:test";
import { personSlug, photoFor } from "./people";
import { portfolio } from "./seed";

describe("headshots", () => {
	it("turns a name into a file-safe slug", () => {
		expect(personSlug("  Renee Castellanos ")).toBe("renee-castellanos");
		expect(personSlug("Shruti Bharadwaj")).toBe("shruti-bharadwaj");
	});

	it("has a photo, on disk, for everyone in the sample data", async () => {
		const chains = Object.values(portfolio.orgChain).flatMap((c) => Object.values(c));
		const names = [...portfolio.managers, ...portfolio.employees].map((x) => x.name).concat(chains);
		for (const name of new Set(names)) {
			const url = photoFor(name);
			expect(url, name).toBeDefined();
			expect(await Bun.file(`public${url}`).exists(), name).toBe(true);
		}
	});

	it("has no photo for someone who isn't in the data", () => {
		expect(photoFor("Nobody Here")).toBeUndefined();
	});
});
