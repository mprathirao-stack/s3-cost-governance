/**
 * How a team is recognised at a glance: a short key and one colour, used everywhere the team
 * appears (like a project key in an issue tracker). White text on every colour meets WCAG AA.
 */
const COLORS = [
	"oklch(0.5 0.11 165)", // green
	"oklch(0.5 0.15 275)", // indigo
	"oklch(0.52 0.16 30)", // brick
	"oklch(0.5 0.13 320)", // plum
	"oklch(0.5 0.09 70)", // ochre
	"oklch(0.5 0.12 240)", // blue
] as const;

/** "Data Platform" → "DP", "ML Platform" → "ML", "Growth" → "GR". */
export function teamKey(team: string) {
	const words = team.split(/\s+/).filter(Boolean);
	const [first = "", second] = words;
	if (/^[A-Z]{2,}$/.test(first)) return first.slice(0, 2);
	if (!second) return first.slice(0, 2).toUpperCase();
	return `${first[0] ?? ""}${second[0] ?? ""}`.toUpperCase();
}

/** A team's colour, chosen from its id ("m3" → the third colour) so it never changes between pages. */
export function teamColor(managerId: string) {
	const n = Number(managerId.replace(/\D/g, ""));
	const index = Number.isFinite(n) && n > 0 ? (n - 1) % COLORS.length : 0;
	return COLORS[index] ?? COLORS[0];
}

/** Teams with an icon (generated in the iceberg mark's style), by manager id. */
const ICONS = new Set(["m1", "m2", "m3", "m4", "m5", "m6"]);

/** The URL of a team's icon, or undefined if it has none (then the key on its colour is shown). */
export const teamIcon = (managerId: string) => (ICONS.has(managerId) ? `/teams/${managerId}.png` : undefined);
