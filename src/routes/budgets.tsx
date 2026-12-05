import { createFileRoute } from "@tanstack/react-router";
import { BudgetChart } from "#/components/app/budget-chart";
import { BudgetInput } from "#/components/app/budget-input";
import { useDemo } from "#/components/app/demo";
import { PageHeader } from "#/components/app/page-header";
import { Panel } from "#/components/app/panel";
import { PersonChip } from "#/components/app/person-chip";
import { ToneBadge } from "#/components/app/tone-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { signedUsd, usd } from "#/lib/format";
import { allocationGap, budgetStatus, managerSpend, orgSummary } from "#/lib/rules";
import { budgetLabel } from "#/lib/tones";

export const Route = createFileRoute("/budgets")({
	head: () => ({ meta: [{ title: "Budgets · S3 Cost Governance" }] }),
	component: Budgets,
});

function Budgets() {
	const { portfolio: p, approvals } = useDemo();
	const s = orgSummary(p, approvals);

	return (
		<>
			<PageHeader
				eyebrow="Budgets"
				title="Set each team's monthly S3 budget"
				lead={`Finance sets ${usd(s.totalBudget)} across ${p.managers.length} teams. Change a budget and the chart, statuses and overview follow at once.`}
			/>

			<Panel title="Spend vs budget" description="This month, by team.">
				<BudgetChart
					data={p.managers.map((m) => ({
						team: m.team,
						managerId: m.id,
						spend: managerSpend(p, m.id),
						budget: m.budget,
					}))}
				/>
			</Panel>

			<Panel
				title="Team budgets"
				description="Over-allocated means the manager handed out more to their people than this budget."
				flush
			>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className="pl-6">Manager</TableHead>
							<TableHead className="text-right">Spend</TableHead>
							<TableHead>Monthly budget</TableHead>
							<TableHead className="text-right">Variance</TableHead>
							<TableHead>Status</TableHead>
							<TableHead className="pr-6">Allocations</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{p.managers.map((m) => {
							const spend = managerSpend(p, m.id);
							const status = budgetStatus(spend, m.budget);
							const gap = allocationGap(p, m.id);
							return (
								<TableRow key={m.id}>
									<TableCell className="pl-6">
										<PersonChip name={m.name} team={{ managerId: m.id, name: m.team }} />
									</TableCell>
									<TableCell className="text-right tabular-nums">{usd(spend)}</TableCell>
									<TableCell>
										<BudgetInput managerId={m.id} label={`Monthly budget for ${m.team}`} value={m.budget} />
									</TableCell>
									<TableCell
										className={`text-right tabular-nums ${status.over ? "text-destructive" : "text-muted-foreground"}`}
									>
										{signedUsd(status.delta)}
									</TableCell>
									<TableCell>
										<ToneBadge {...budgetLabel(status.over)} />
									</TableCell>
									<TableCell className="pr-6">
										{gap > 0 ? (
											<ToneBadge tone="warning" label={`Over-allocated by ${usd(gap)}`} />
										) : (
											<span className="text-muted-foreground text-sm">Fits the budget</span>
										)}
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
