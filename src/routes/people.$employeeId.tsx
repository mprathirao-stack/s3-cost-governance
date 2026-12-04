import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { BudgetMeter } from "#/components/app/budget-meter";
import { useDemo } from "#/components/app/demo";
import { EscalationPath } from "#/components/app/escalation-path";
import { ForecastNotes } from "#/components/app/forecast-notes";
import { PageHeader } from "#/components/app/page-header";
import { Panel } from "#/components/app/panel";
import { PersonChip } from "#/components/app/person-chip";
import { StatCard } from "#/components/app/stat-card";
import { ToneBadge } from "#/components/app/tone-badge";
import { TypeDonutChart } from "#/components/app/type-donut-chart";
import { NotFound } from "#/components/site/not-found";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { daysAgo, tb, usd } from "#/lib/format";
import {
	datasetInsight,
	datasetsOf,
	employeeSpend,
	getManager,
	isReviewOverdue,
	POLICY,
	spendByType,
} from "#/lib/rules";
import { budgetLabel, reviewLabel } from "#/lib/tones";

export const Route = createFileRoute("/people/$employeeId")({
	// An unknown id is a real 404 (not a 200 with an error message), and a known one names the tab.
	loader: async ({ params, parentMatchPromise }) => {
		const { loaderData } = await parentMatchPromise;
		const row = loaderData?.employees.find((x) => x.id === params.employeeId);
		if (!row) throw notFound();
		return { title: row.name };
	},
	head: ({ loaderData }) => ({
		meta: [{ title: `${loaderData?.title ?? "Person"} · S3 Cost Governance` }],
	}),
	component: Person,
});

function Person() {
	const { employeeId } = Route.useParams();
	const { portfolio: p } = useDemo();
	const person = p.employees.find((e) => e.id === employeeId);
	if (!person) return <NotFound />;

	const manager = getManager(p, person.managerId);
	const datasets = datasetsOf(p, person.id);
	const spend = employeeSpend(p, person.id);
	const overdue = isReviewOverdue(p, person);
	const actions = datasets.filter(
		(d) => datasetInsight(p, d).tone !== "neutral" && datasetInsight(p, d).tone !== "good",
	);
	const totalTb = datasets.reduce((sum, d) => sum + d.sizeTb, 0);

	return (
		<>
			<PageHeader
				eyebrow={`${manager.team} · reports to ${manager.name}`}
				title={<PersonChip name={person.name} size="lg" />}
				lead={
					<>
						{datasets.length} datasets, {usd(spend)} a month.{" "}
						<Link
							to="/teams/$managerId"
							params={{ managerId: manager.id }}
							className="font-medium text-brand text-base hover:underline"
						>
							Back to {manager.name}'s team
						</Link>
					</>
				}
				aside={<ToneBadge {...budgetLabel(spend > person.budget)} />}
			/>

			<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
				<StatCard label="Monthly spend" value={usd(spend)}>
					<BudgetMeter spend={spend} budget={person.budget} />
				</StatCard>
				<StatCard label="Last storage review" value={person.lastReviewedAt ?? "Never"}>
					<ToneBadge {...reviewLabel(overdue)} />
				</StatCard>
				<StatCard label="Stored" value={tb(totalTb)}>
					Across {datasets.length} datasets.
				</StatCard>
				<StatCard
					label="Actions this month"
					value={actions.length}
					emphasis={actions.length > 0 ? "critical" : undefined}
				>
					Datasets with a suggested change below.
				</StatCard>
			</div>

			{overdue && (
				<section
					aria-labelledby="escalating"
					className="rounded-3xl border border-destructive/30 bg-destructive/5 p-6 md:flex md:items-start md:gap-10"
				>
					<div className="max-w-sm">
						<h2 id="escalating" className="font-semibold text-lg tracking-tight">
							Review overdue: escalating
						</h2>
						<p className="mt-2 text-muted-foreground text-sm">
							{person.name} hasn't reviewed their storage in the last {POLICY.reviewDueDays} days, so it goes
							up the chain until someone does.
						</p>
					</div>
					<div className="mt-5 md:mt-0">
						<EscalationPath managerId={manager.id} active />
					</div>
				</section>
			)}

			<Panel title="Datasets" description="Each dataset's single most useful next step." flush>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className="pl-6">Dataset</TableHead>
							<TableHead>Type</TableHead>
							<TableHead className="text-right">Spend</TableHead>
							<TableHead className="text-right">Size</TableHead>
							<TableHead>Last read</TableHead>
							<TableHead className="text-right">Retention</TableHead>
							<TableHead className="pr-6">Suggested action</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{datasets.map((d) => {
							const insight = datasetInsight(p, d);
							return (
								<TableRow key={d.id} className="align-top">
									<TableCell className="pl-6">
										<Link
											to="/datasets/$datasetId"
											params={{ datasetId: d.id }}
											className="font-medium hover:text-brand hover:underline"
										>
											{d.name}
										</Link>
										<div className="text-muted-foreground text-xs">{d.environment}</div>
									</TableCell>
									<TableCell className="text-muted-foreground">{d.type}</TableCell>
									<TableCell className="text-right tabular-nums">{usd(d.spend)}</TableCell>
									<TableCell className="text-right text-muted-foreground tabular-nums">
										{tb(d.sizeTb)}
									</TableCell>
									<TableCell className="text-muted-foreground">{daysAgo(d.lastAccessedDays)}</TableCell>
									<TableCell className="text-right tabular-nums">{d.currentRetentionDays}d</TableCell>
									<TableCell className="max-w-xs whitespace-normal pr-6">
										<ToneBadge tone={insight.tone} label={insight.label} />
										<p className="mt-1 text-muted-foreground text-xs">{insight.detail}</p>
									</TableCell>
								</TableRow>
							);
						})}
						{datasets.length === 0 && (
							<TableRow>
								<TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
									{person.name} doesn't own any datasets.
								</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>
			</Panel>

			<div className="grid gap-5 lg:grid-cols-3">
				<Panel title="Spend by type">
					{datasets.length > 0 ? (
						<TypeDonutChart data={spendByType(datasets)} />
					) : (
						<p className="text-muted-foreground text-sm">No spend yet.</p>
					)}
				</Panel>
				<Panel
					title="Forecast review"
					description="Datasets with a spend forecast, and the notes from each monthly check."
					className="lg:col-span-2"
				>
					<ForecastNotes
						author={person.name}
						datasets={datasets.filter((d) => d.forecastSpend !== undefined)}
					/>
				</Panel>
			</div>
		</>
	);
}
