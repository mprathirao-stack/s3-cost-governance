/**
 * Writes the mock AWS exports visitors can open on the Import page. Run `bun run samples` after
 * changing the seed; a test fails if the files and the seed disagree.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { CUR_FILE, LENS_FILE, sampleCur, sampleLens } from "#/lib/sample-exports";
import { portfolio } from "#/lib/seed";

await mkdir("public/sample", { recursive: true });
await writeFile(`public/sample/${CUR_FILE}`, sampleCur(portfolio));
await writeFile(`public/sample/${LENS_FILE}`, sampleLens(portfolio));
console.log(`Wrote public/sample/${CUR_FILE} and public/sample/${LENS_FILE}`);
