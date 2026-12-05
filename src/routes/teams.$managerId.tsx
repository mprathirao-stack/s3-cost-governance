import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { BudgetMeter } from "#/components/app/budget-meter";
import { useDemo } from "#/components/app/demo";
import { EscalationPath } from "#/components/app/escalation-path";
import { PageHeader } from "#/components/app/page-header";
import { Panel } from "#/components/app/panel";
import { PersonChip } from "#/components/app/person-chip";
import { SpendBarsChart } from "#/components/app/spend-bars-chart";
import { StatCard, StatStrip } from "#/components/app/stat-card";
import { ToneBadge } from "#/components/app/tone-badge";
import { NotFound } from "#/components/site/not-found";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { usd } from "#/lib/format";
import {
	allocationGap,
	budgetStatus,
	datasetsOf,
	employeeSpend,
	employeesOf,
	isReviewOverdue,
	managerSpend,
	pendingSavings,
} from "#/lib/rules";
import { budgetLabel, reviewLabel } from "#/lib/tones";

export const Route = createFileRoute("/teams/$managerId")({
	// An unknown id is a real 404 (not a 200 with an error message), and a known one names the tab.
	loader: async ({ params, parentMatchPromise }) => {
		const { loaderData } = await parentMatchPromise;
		const row = loaderData?.managers.find((x) => x.id === params.managerId);
		if (!row) throw notFound();
		return { title: row.team };
	},
	head: ({ loaderData }) => ({
		meta: [{ title: `${loaderData?.title ?? "Team"} · S3 Cost Governance` }],
	}),
	component: Team,
});

function Team() {
	const { managerId } = Route.useParams();
	const { portfolio: p, approvals } = useDemo();
	const manager = p.managers.find((m) => m.id === managerId);
	if (!manager) return <NotFound />;

	const spend = managerSpend(p, manager.id);
	const status = budgetStatus(spend, manager.budget);
	const people = employeesOf(p, manager.id);
	const overdue = people.filter((e) => isReviewOverdue(p, e));
	const allocated = people.reduce((sum, e) => sum + e.budget, 0);
	const gap = allocationGap(p, manager.id);

	return (
		<>
			<PageHeader
				eyebrow={`Team · ${manager.team}`}
				title={<PersonChip name={manager.name} size="lg" />}
				lead={`${people.length} people, ${usd(spend)} a month in S3.`}
				aside={<ToneBadge {...budgetLabel(status.over)} />}
			/>

			<StatStrip>
				<StatCard label="Team spend" value={usd(spend)}>
					<BudgetMeter spend={spend} budget={manager.budget} />
				</StatCard>
				<StatCard
					label="Handed out to people"
					value={usd(allocated)}
					emphasis={gap > 0 ? "critical" : undefined}
				>
					{gap > 0
						? `${usd(gap)} more than the team's ${usd(manager.budget)} budget.`
						: "Within the team budget."}
				</StatCard>
				<StatCard
					label="Reviews overdue"
					value={overdue.length}
					emphasis={overdue.length > 0 ? "critical" : undefined}
				>
					{overdue.length > 0 ? (
						<ul className="flex flex-wrap gap-x-3 gap-y-1.5">
							{overdue.map((e) => (
								<li key={e.id}>
									<PersonChip name={e.name} size="xs" />
								</li>
							))}
						</ul>
					) : (
						`Everyone reviewed in the last ${p.policy.reviewDueDays} days.`
					)}
				</StatCard>
				<StatCard
					label="Savings awaiting you"
					value={`${usd(pendingSavings(p, approvals, manager.id))}/mo`}
					emphasis="brand"
				>
					<Link
						to="/approvals"
						search={{ status: "pending", team: manager.id }}
						className="font-medium text-brand hover:underline"
					>
						Review {manager.team}'s requests
					</Link>
				</StatCard>
			</StatStrip>

			<div className="grid gap-5 lg:grid-cols-3">
				<Panel
					title="Spend by person"
					description="Red bars are over their own budget."
					className="lg:col-span-2"
				>
					<SpendBarsChart
						data={people.map((e) => {
							const s = employeeSpend(p, e.id);
							return { name: e.name, spend: s, over: s > e.budget };
						})}
					/>
				</Panel>
				<Panel title="Escalation path" description="Who hears about a missed monthly review, in order.">
					<EscalationPath managerId={manager.id} />
				</Panel>
			</div>

			<Panel
				title="People"
				description="Each person's datasets, rolled up against the budget their manager gave them."
				flush
			>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className="pl-6">Person</TableHead>
							<TableHead>Spend vs budget</TableHead>
							<TableHead className="text-right">Datasets</TableHead>
							<TableHead>Last review</TableHead>
							<TableHead>Review</TableHead>
							<TableHead className="pr-6">
								<span className="sr-only">Open</span>
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{people.map((e) => (
							<TableRow key={e.id}>
								<TableCell className="pl-6">
									<PersonChip name={e.name} />
								</TableCell>
								<TableCell>
									<BudgetMeter spend={employeeSpend(p, e.id)} budget={e.budget} className="w-48" />
								</TableCell>
								<TableCell className="text-right tabular-nums">{datasetsOf(p, e.id).length}</TableCell>
								<TableCell className="text-muted-foreground tabular-nums">
									{e.lastReviewedAt ?? "Never"}
								</TableCell>
								<TableCell>
									<ToneBadge {...reviewLabel(isReviewOverdue(p, e))} />
								</TableCell>
								<TableCell className="pr-6 text-right">
									<Link
										to="/people/$employeeId"
										params={{ employeeId: e.id }}
										aria-label={`Datasets: ${e.name}`}
										className="group inline-flex items-center gap-1 font-medium text-brand text-sm hover:underline"
									>
										Datasets
										<ArrowRight
											aria-hidden="true"
											className="size-4 transition-transform group-hover:translate-x-0.5"
										/>
									</Link>
								</TableCell>
							</TableRow>
						))}
						{people.length === 0 && (
							<TableRow>
								<TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
									Nobody reports to {manager.name} yet.
								</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>
			</Panel>
		</>
	);
}
