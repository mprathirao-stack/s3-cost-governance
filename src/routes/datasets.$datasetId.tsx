import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useDemo } from "#/components/app/demo";
import { PageHeader } from "#/components/app/page-header";
import { Panel } from "#/components/app/panel";
import { PartitionChart } from "#/components/app/partition-chart";
import { PersonChip } from "#/components/app/person-chip";
import { RetentionProposal } from "#/components/app/retention-proposal";
import { TierProposal } from "#/components/app/tier-proposal";
import { ToneBadge } from "#/components/app/tone-badge";
import { NotFound } from "#/components/site/not-found";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { daysAgo, percent, signedUsd, tb, usd } from "#/lib/format";
import { classForAge, datasetInsight, ownerOf } from "#/lib/rules";
import { approvalLabel } from "#/lib/tones";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/datasets/$datasetId")({
	// An unknown id is a real 404 (not a 200 with an error message), and a known one names the tab.
	loader: async ({ params, parentMatchPromise }) => {
		const { loaderData } = await parentMatchPromise;
		// An unowned prefix becomes a dataset once someone claims it in the demo, so its address is real too.
		const row = [...(loaderData?.datasets ?? []), ...(loaderData?.unowned ?? [])].find(
			(x) => x.id === params.datasetId,
		);
		if (!row) throw notFound();
		return { title: row.name };
	},
	head: ({ loaderData }) => ({
		meta: [{ title: `${loaderData?.title ?? "Dataset"} · S3 Cost Governance` }],
	}),
	component: DatasetPage,
});

const BANNER = {
	critical: "border-destructive/30 bg-destructive/5",
	warning: "border-chart-3/50 bg-chart-3/10",
	good: "border-brand/30 bg-brand/5",
	neutral: "bg-muted/40",
} as const;

function DatasetPage() {
	const { datasetId } = Route.useParams();
	const { portfolio: p, approvals } = useDemo();
	const d = p.datasets.find((x) => x.id === datasetId);
	if (!d) return <NotFound />;

	const { employee, manager } = ownerOf(p, d.id);
	const insight = datasetInsight(p, d);
	const partitions = p.partitions[d.id];
	const requests = approvals.filter((a) => a.datasetId === d.id);

	const facts: [string, React.ReactNode][] = [
		["Owner", <PersonChip key="owner" name={employee.name} />],
		[
			"Manager",
			<PersonChip key="manager" name={manager.name} team={{ managerId: manager.id, name: manager.team }} />,
		],
		["Monthly spend", usd(d.spend)],
		[
			"Last month",
			d.lastMonthSpend === undefined
				? "Didn't exist"
				: `${usd(d.lastMonthSpend)} (${signedUsd(d.spend - d.lastMonthSpend)})`,
		],
		["Storage class", d.storageClass],
		["Size", tb(d.sizeTb)],
		["Last read", daysAgo(d.lastAccessedDays)],
		["Retention", `${d.currentRetentionDays} days (suggested ${d.suggestedRetentionDays})`],
		["Forecast", d.forecastSpend === undefined ? "Not forecasted" : `${usd(d.forecastSpend)}/mo`],
		["Created", d.createdAt ?? "Unknown"],
	];

	return (
		<>
			<PageHeader
				eyebrow={`Dataset · ${d.type} · ${d.environment}`}
				title={d.name}
				lead={
					<>
						<code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-sm">{d.s3Path}</code>{" "}
						<Link
							to="/people/$employeeId"
							params={{ employeeId: employee.id }}
							className="font-medium text-base text-brand hover:underline"
						>
							Back to {employee.name}'s datasets
						</Link>
					</>
				}
			/>

			<div
				role="note"
				className={cn("flex flex-wrap items-center gap-3 rounded-xl border p-5", BANNER[insight.tone])}
			>
				<ToneBadge tone={insight.tone} label={insight.label} />
				<div className="min-w-0 flex-1 text-sm">
					<p>{insight.detail}</p>
					<p className="mt-1 text-muted-foreground">
						<span className="font-medium text-foreground">Recommended because</span>{" "}
						{insight.because[0]?.toLowerCase()}
						{insight.because.slice(1)}
					</p>
				</div>
			</div>

			<div className="grid gap-5 lg:grid-cols-3 [&>*]:min-w-0">
				<Panel title="Facts" className="lg:col-span-1">
					<dl className="divide-y text-sm">
						{facts.map(([label, value]) => (
							<div key={label} className="flex items-center justify-between gap-4 py-2.5 first:pt-0">
								<dt className="text-muted-foreground">{label}</dt>
								<dd className="text-right font-medium tabular-nums">{value}</dd>
							</div>
						))}
					</dl>
				</Panel>
				<Panel
					title="Data by last read"
					description={
						partitions
							? `${percent(partitions.unusedFraction)} hasn't been read in 180+ days: ${tb(partitions.candidateDeletionSizeTb)} could be deleted.`
							: "Partition-level access data isn't collected for this dataset yet."
					}
					className="lg:col-span-2"
				>
					{partitions ? (
						<PartitionChart bins={partitions.bins.map((b) => ({ ...b, tier: classForAge(p, b.minDays) }))} />
					) : (
						<p className="text-muted-foreground text-sm">
							Turn on S3 access logging for this prefix to see which partitions are never read.
						</p>
					)}
				</Panel>
			</div>

			<div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
				<Panel
					title="Move to a cheaper storage class"
					description={`Sends a request to ${manager.name}. Savings are estimates from S3 list prices; retrieval fees aren't included.`}
				>
					<TierProposal dataset={d} />
				</Panel>
				<Panel
					title="Propose a retention change"
					description={`Sends a request to ${manager.name}. Savings are an estimate: storage scales with the days kept.`}
				>
					<RetentionProposal dataset={d} />
				</Panel>
			</div>

			<div className="grid gap-5 [&>*]:min-w-0">
				<Panel title="Cleanup requests" description="Every request for this dataset, newest last." flush>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead className="pl-6">Change</TableHead>
								<TableHead className="text-right">Saves</TableHead>
								<TableHead>Raised</TableHead>
								<TableHead className="pr-6">Status</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{requests.map((r) => (
								<TableRow key={r.id}>
									<TableCell className="whitespace-normal pl-6">{r.proposedChange}</TableCell>
									<TableCell className="text-right tabular-nums">{usd(r.estimatedSavings)}/mo</TableCell>
									<TableCell className="text-muted-foreground tabular-nums">{r.createdAt}</TableCell>
									<TableCell className="pr-6">
										<ToneBadge {...approvalLabel(r.status)} />
									</TableCell>
								</TableRow>
							))}
							{requests.length === 0 && (
								<TableRow>
									<TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
										No cleanup requests for this dataset yet.
									</TableCell>
								</TableRow>
							)}
						</TableBody>
					</Table>
				</Panel>
			</div>

			<Panel title="Review notes">
				<ul className="space-y-2 text-sm">
					{d.reviewNotes.map((n) => (
						<li key={`${n.date}-${n.note}`}>
							<span className="font-medium">{n.author}</span>{" "}
							<span className="text-muted-foreground text-xs">({n.date})</span>: {n.note}
						</li>
					))}
					{d.reviewNotes.length === 0 && (
						<li className="text-muted-foreground">
							No review notes yet. Owners add them from their{" "}
							<Link
								to="/people/$employeeId"
								params={{ employeeId: employee.id }}
								className="font-medium text-brand hover:underline"
							>
								datasets page
							</Link>
							.
						</li>
					)}
				</ul>
			</Panel>
		</>
	);
}
