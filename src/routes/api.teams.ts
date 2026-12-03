import { createFileRoute } from "@tanstack/react-router";
import { teamSpendReport } from "#/lib/rules";
import { portfolio } from "#/lib/seed";

/** GET /api/teams — each team's monthly S3 spend against its budget, most over budget first (synthetic data). */
export const Route = createFileRoute("/api/teams")({
	server: {
		handlers: {
			GET: () => Response.json(teamSpendReport(portfolio)),
		},
	},
});
