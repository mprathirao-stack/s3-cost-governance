import { createFileRoute } from "@tanstack/react-router";
import { CUR_FILE, LENS_FILE, sampleCur, sampleLens } from "#/lib/sample-exports";
import { portfolio } from "#/lib/seed";

const SAMPLES: Record<string, () => string> = {
	[CUR_FILE]: () => sampleCur(portfolio),
	[LENS_FILE]: () => sampleLens(portfolio),
};

/**
 * GET /api/sample/<file> — a mock AWS export as plain text, so "Open" shows it in the browser.
 * The same file under /sample/ is served as text/csv, which browsers download instead.
 */
export const Route = createFileRoute("/api/sample/$file")({
	server: {
		handlers: {
			GET: ({ params }) => {
				const make = Object.hasOwn(SAMPLES, params.file) ? SAMPLES[params.file] : undefined;
				if (!make) return new Response("There is no sample file with that name.", { status: 404 });
				return new Response(make(), {
					headers: {
						"content-type": "text/plain; charset=utf-8",
						"content-disposition": `inline; filename="${params.file}"`,
						"x-content-type-options": "nosniff",
					},
				});
			},
		},
	},
});
