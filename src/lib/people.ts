/**
 * Headshots for the fictional people in the sample data. They are AI-generated portraits, so no
 * real person is cast as an employee. Anyone not listed shows initials instead.
 */
const PHOTOS = new Set([
	"adam-kowalski",
	"alex-li",
	"brian-mo",
	"casey-nguyen",
	"chris-anderson",
	"dana-whitfield",
	"drew-ellison",
	"harper-singh",
	"jamie-ortiz",
	"jordan-kim",
	"jordan-silva",
	"marcus-bell",
	"maya-lindqvist",
	"minyi-huang",
	"morgan-lee",
	"morgan-reyes",
	"priya-nair",
	"priya-rao",
	"reese-coleman",
	"renee-castellanos",
	"riley-brooks",
	"sam-okafor",
	"sam-patel",
	"shruti-bharadwaj",
	"skyler-diaz",
	"taylor-chen",
	"yi-yin",
]);

/** "Renee Castellanos" → "renee-castellanos". */
export const personSlug = (name: string) =>
	name
		.trim()
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

/** The URL of someone's headshot, or undefined if there isn't one. */
export function photoFor(name: string) {
	const slug = personSlug(name);
	return PHOTOS.has(slug) ? `/people/${slug}.webp` : undefined;
}
