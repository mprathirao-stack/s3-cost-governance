import { Download } from "lucide-react";
import { downloadCsv } from "#/components/app/download-csv";
import { ImportProblemTable } from "#/components/app/import-problem-table";
import { Panel } from "#/components/app/panel";
import { PersonChip } from "#/components/app/person-chip";
import { StatCard, StatStrip } from "#/components/app/stat-card";
import { ToneBadge } from "#/components/app/tone-badge";
import { Button } from "#/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { applyImport, importCur, importLens, problemsCsv } from "#/lib/aws-import";
import { signedUsd, usd, usdCents } from "#/lib/format";
import type { Portfolio } from "#/lib/model";
import { managerSpend, unownedSpend } from "#/lib/rules";

/** Import both files against the catalog, then apply them to a copy of the portfolio. */
export const runImport = (p: Portfolio, curText: string, lensText: string) => {
	const cur = importCur(p, curText);
	const lens = importLens(p, lensText);
	return { cur, lens, imported: applyImport(p, cur, lens) };
};

export type ImportRun = ReturnType<typeof runImport>;

/** What the import did: the reconciliation, each team against the app, and every line not charged. */
export function ImportResult({ p, result }: { p: Portfolio; result: ImportRun }) {
	const { cur, lens, imported } = result;
	const sum = (xs: (number | null)[]) => xs.reduce<number>((t, x) => t + (x ?? 0), 0);
	const charged = sum(Object.values(cur.attributed));
	const leftOut = sum(cur.excluded.map((x) => x.cents));
	const rejected = sum(cur.rejected.map((x) => x.cents));
	const reconciles = charged + leftOut + rejected === cur.totalCents;
	const problems = [
		...cur.rejected.map((r) => ({ file: "Cost and Usage Report", ...r })),
		...lens.rejected.map((r) => ({ file: "Storage Lens", ...r })),
	];
	const teams = [
		...p.managers.map((m) => ({
			key: m.id,
			who: <PersonChip name={m.name} team={{ managerId: m.id, name: m.team }} />,
			imported: managerSpend(imported, m.id),
			app: managerSpend(p, m.id),
		})),
		{
			key: "unowned",
			who: <span className="font-medium">Unowned</span>,
			imported: unownedSpend(imported),
			app: unownedSpend(p),
		},
	];

	return (
		<>
			<div role="status" className="rounded-xl border border-brand/30 bg-brand/5 p-5 text-sm">
				<p className="font-medium">
					{reconciles ? "The bill reconciles to the cent" : "The bill doesn't reconcile"}:{" "}
					<span className="tabular-nums">
						{usdCents(charged)} charged + {usdCents(leftOut)} left out + {usdCents(rejected)} rejected ={" "}
						{usdCents(cur.totalCents)}
					</span>
				</p>
				<p className="mt-1 text-muted-foreground">
					{cur.lines} bill lines and {lens.lines} Storage Lens rows read. {Object.keys(lens.sizes).length}{" "}
					datasets sized; the account roll-up skipped; {lens.otherMetrics} object-count rows not used yet.
				</p>
			</div>

			<StatStrip>
				<StatCard label="Bill total" value={usdCents(cur.totalCents)}>
					Every amount in the file
				</StatCard>
				<StatCard label="Charged to datasets" value={usdCents(charged)} emphasis="brand">
					{Object.keys(cur.attributed).length} datasets and unowned prefixes
				</StatCard>
				<StatCard label="Left out on purpose" value={usdCents(leftOut)}>
					{cur.excluded.length} lines that aren't S3 usage
				</StatCard>
				<StatCard label="Rejected" value={usdCents(rejected)} emphasis="critical">
					{problems.length} lines, listed below
				</StatCard>
			</StatStrip>

			<Panel
				title="Spend by team: the import against the app"
				description="The mock files were made from the demo company, so each team should match to the dollar."
				flush
			>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className="pl-6">Team</TableHead>
							<TableHead className="text-right">From the import</TableHead>
							<TableHead className="text-right">In the app</TableHead>
							<TableHead className="pr-6">Check</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{teams.map((t) => {
							const gap = Math.round(t.imported - t.app);
							return (
								<TableRow key={t.key}>
									<TableCell className="pl-6">{t.who}</TableCell>
									<TableCell className="text-right tabular-nums">{usd(t.imported)}</TableCell>
									<TableCell className="text-right tabular-nums">{usd(t.app)}</TableCell>
									<TableCell className="pr-6">
										{gap === 0 ? (
											<ToneBadge tone="good" label="Matches" />
										) : (
											<ToneBadge tone="warning" label={`Off by ${signedUsd(gap)}`} />
										)}
									</TableCell>
								</TableRow>
							);
						})}
					</TableBody>
				</Table>
			</Panel>

			<Panel
				title="Rejected lines"
				description="Fix these at the source (add the prefix to the catalog, or correct the export), then import again."
				action={
					<Button
						variant="outline"
						size="sm"
						onClick={() => downloadCsv("rejected-lines.csv", problemsCsv(cur, lens))}
					>
						<Download aria-hidden="true" />
						Download CSV
					</Button>
				}
				flush
			>
				<ImportProblemTable rows={problems} />
			</Panel>

			<Panel title="Left out on purpose" description="Not S3 usage, so not charged to any dataset." flush>
				<ImportProblemTable rows={cur.excluded.map((r) => ({ file: "Cost and Usage Report", ...r }))} />
			</Panel>
		</>
	);
}
