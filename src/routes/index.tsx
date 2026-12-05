import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { BudgetMeter } from "#/components/app/budget-meter";
import { CoverageCard } from "#/components/app/coverage-card";
import { useDemo } from "#/components/app/demo";
import { DemoTour } from "#/components/app/demo-tour";
import { PageHeader } from "#/components/app/page-header";
import { Panel } from "#/components/app/panel";
import { PersonChip } from "#/components/app/person-chip";
import { SpendBreakdown } from "#/components/app/spend-breakdown";
import { SpendTrendChart } from "#/components/app/spend-trend-chart";
import { SpendWalk } from "#/components/app/spend-walk";
import { StatCard, StatStrip } from "#/components/app/stat-card";
import { TeamMark } from "#/components/app/team-mark";
import { TieringCard } from "#/components/app/tiering-card";
import { ToneBadge } from "#/components/app/tone-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { signedUsd, usd } from "#/lib/format";
import {
	allocationGap,
	budgetStatus,
	datasetInsight,
	employeesOf,
	isReviewOverdue,
	managerSpend,
	orgSummary,
	ownerOf,
	pendingSavings,
	spendTrend,
} from "#/lib/rules";
import { budgetLabel } from "#/lib/tones";

export const Route = createFileRoute("/")({
	head: () => ({ meta: [{ title: "Overview · S3 Cost Governance" }] }),
	component: Overview,
});

function Overview() {
	const { portfolio: p, approvals } = useDemo();
	const s = orgSummary(p, approvals);
	const org = budgetStatus(s.totalSpend, s.totalBudget);

	// The datasets that need someone this month: the critical and warning actions, biggest spend first.
	const attention = p.datasets
		.map((d) => ({ d, insight: datasetInsight(p, d) }))
		.filter(({ insight }) => insight.tone === "critical" || insight.label === "Over forecast")
		.sort((a, b) => b.d.spend - a.d.spend)
		.slice(0, 5);
	const overAllocated = p.managers.filter((m) => allocationGap(p, m.id) > 0);

	return (
		<>
			<PageHeader
				eyebrow="Org overview"
				title={`S3 spend is ${usd(s.totalSpend)} a month`}
				lead={
					org.over
						? `${usd(org.delta)} over the combined team budgets, ${usd(s.unownedSpend)} of it with no owner. ${s.overBudgetTeams} of ${p.managers.length} teams are over.`
						: `Within the combined team budgets, with ${usd(-org.delta)} to spare.`
				}
				aside={<ToneBadge {...budgetLabel(org.over)} />}
			/>

			<DemoTour />

			<StatStrip>
				<StatCard label="Monthly spend" value={usd(s.totalSpend)}>
					<BudgetMeter spend={s.totalSpend} budget={s.totalBudget} />
				</StatCard>
				<StatCard
					label="Teams over budget"
					value={`${s.overBudgetTeams} of ${p.managers.length}`}
					emphasis={s.overBudgetTeams > 0 ? "critical" : undefined}
				>
					Spend rolled up from every dataset the team owns.
				</StatCard>
				<StatCard
					label="Reviews overdue"
					value={s.overdueReviews}
					emphasis={s.overdueReviews > 0 ? "critical" : undefined}
				>
					People who haven't reviewed their storage in {p.policy.reviewDueDays} days. Each one escalates.
				</StatCard>
				<StatCard label="Savings awaiting a decision" value={`${usd(s.pendingSavings)}/mo`} emphasis="brand">
					<Link
						to="/approvals"
						search={{ status: "pending" }}
						className="font-medium text-brand hover:underline"
					>
						{s.pendingRequests} cleanup requests to review
					</Link>
				</StatCard>
			</StatStrip>

			<div className="grid items-start gap-5 lg:grid-cols-3">
				<Panel
					title="Spend over time"
					description="Org-wide monthly S3 spend. This month is rolled up live from the datasets."
					className="lg:col-span-2"
				>
					<SpendTrendChart data={spendTrend(p)} />
				</Panel>
				<Panel title="Needs attention" description="The biggest datasets with a problem this month.">
					<ul className="divide-y">
						{attention.map(({ d, insight }) => (
							<li key={d.id} className="py-3 first:pt-0">
								<div className="flex items-center justify-between gap-3">
									<Link
										to="/datasets/$datasetId"
										params={{ datasetId: d.id }}
										className="truncate font-medium hover:text-brand hover:underline"
									>
										{d.name}
									</Link>
									<span className="shrink-0 text-muted-foreground text-sm tabular-nums">
										{usd(d.spend)}/mo
									</span>
								</div>
								<div className="mt-1.5 flex items-center gap-2 text-muted-foreground text-xs">
									<ToneBadge tone={insight.tone} label={insight.label} />
									<PersonChip name={ownerOf(p, d.id).employee.name} size="xs" />
								</div>
							</li>
						))}
						{overAllocated.map((m) => (
							<li key={m.id} className="py-3">
								<span className="flex items-center gap-2">
									<TeamMark managerId={m.id} team={m.team} />
									<Link
										to="/teams/$managerId"
										params={{ managerId: m.id }}
										className="font-medium hover:text-brand hover:underline"
									>
										{m.team}
									</Link>
								</span>
								<div className="mt-1.5 flex items-center gap-2 text-muted-foreground text-xs">
									<ToneBadge tone="warning" label="Over-allocated" />
									<span>{usd(allocationGap(p, m.id))} more handed out than budgeted</span>
								</div>
							</li>
						))}
						{attention.length + overAllocated.length === 0 && (
							<li className="py-3 text-muted-foreground text-sm">Nothing needs attention this month.</li>
						)}
					</ul>
				</Panel>
			</div>

			<div className="grid items-start gap-5 lg:grid-cols-3 [&>*]:min-w-0">
				<Panel
					title="Why spend changed"
					description="Every dollar of the change since last month, and the datasets behind it."
					className="lg:col-span-2"
				>
					<SpendWalk portfolio={p} />
				</Panel>
				<div className="grid gap-5">
					<CoverageCard portfolio={p} />
					<TieringCard portfolio={p} />
				</div>
			</div>

			<Panel
				title="Where the money goes"
				description="This month's spend, grouped the way you need it, with the change since last month."
			>
				<SpendBreakdown portfolio={p} />
			</Panel>

			<Panel title="Teams" description="Each manager's spend against the budget finance gave them." flush>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className="pl-6">Manager</TableHead>
							<TableHead>Spend vs budget</TableHead>
							<TableHead className="text-right">Variance</TableHead>
							<TableHead>Status</TableHead>
							<TableHead className="text-right">Reviews overdue</TableHead>
							<TableHead className="text-right">Pending savings</TableHead>
							<TableHead className="pr-6">
								<span className="sr-only">Open</span>
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{p.managers.map((m) => {
							const spend = managerSpend(p, m.id);
							const status = budgetStatus(spend, m.budget);
							const overdue = employeesOf(p, m.id).filter((e) => isReviewOverdue(p, e)).length;
							return (
								<TableRow key={m.id}>
									<TableCell className="pl-6">
										<PersonChip name={m.name} team={{ managerId: m.id, name: m.team }} />
									</TableCell>
									<TableCell>
										<BudgetMeter spend={spend} budget={m.budget} className="w-48" />
									</TableCell>
									<TableCell
										className={`text-right tabular-nums ${status.over ? "text-destructive" : "text-muted-foreground"}`}
									>
										{signedUsd(status.delta)}
									</TableCell>
									<TableCell>
										<ToneBadge {...budgetLabel(status.over)} />
									</TableCell>
									<TableCell className="text-right tabular-nums">{overdue}</TableCell>
									<TableCell className="text-right tabular-nums">
										{usd(pendingSavings(p, approvals, m.id))}/mo
									</TableCell>
									<TableCell className="pr-6 text-right">
										<Link
											to="/teams/$managerId"
											params={{ managerId: m.id }}
											aria-label={`Open team: ${m.team}`}
											className="group inline-flex items-center gap-1 font-medium text-brand text-sm hover:underline"
										>
											Open team
											<ArrowRight
												aria-hidden="true"
												className="size-4 transition-transform group-hover:translate-x-0.5"
											/>
										</Link>
									</TableCell>
								</TableRow>
							);
						})}
					</TableBody>
				</Table>
			</Panel>
		</>
	);
}
