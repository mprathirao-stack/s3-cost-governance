import { createServerFn } from "@tanstack/react-start";

/**
 * The whole (synthetic) portfolio. It's small, so the root route loads it once on the server and
 * every page reads from it; swapping this for real billing data would touch only this file.
 */
export const getPortfolio = createServerFn({ method: "GET" }).handler(async () => {
	const { portfolio } = await import("#/lib/seed");
	return portfolio;
});
