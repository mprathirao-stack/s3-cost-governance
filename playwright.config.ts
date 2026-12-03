import { defineConfig } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3100);

// End-to-end tests: a real browser clicking through the app. Uses the Chrome already installed,
// so there's no browser download. Google doesn't ship Chrome for Linux on ARM, so there it uses
// Playwright's own Chromium (`bunx playwright install chromium` once). `bun run test:e2e` starts
// the dev server by itself.
const channel = process.platform === "linux" && process.arch === "arm64" ? undefined : "chrome";
export default defineConfig({
	testDir: "e2e",
	testMatch: "**/*.e2e.ts", // not *.spec.ts, which `bun test` would run
	use: { baseURL: `http://localhost:${port}`, channel },
	webServer: {
		command: `PORT=${port} bun run dev`,
		url: `http://localhost:${port}/health`,
		reuseExistingServer: !process.env.CI,
		timeout: 120_000,
	},
});
