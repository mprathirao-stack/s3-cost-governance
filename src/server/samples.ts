import { createServerFn } from "@tanstack/react-start";

/**
 * The two mock AWS exports, as text. They're the same bytes as the files in public/sample/ (a
 * test checks), so what the page previews and imports is exactly what a visitor can download.
 */
export const getSampleExports = createServerFn({ method: "GET" }).handler(async () => {
	const { CUR_FILE, LENS_FILE, sampleCur, sampleLens } = await import("#/lib/sample-exports");
	const { portfolio } = await import("#/lib/seed");
	return {
		cur: { file: CUR_FILE, text: sampleCur(portfolio) },
		lens: { file: LENS_FILE, text: sampleLens(portfolio) },
	};
});
