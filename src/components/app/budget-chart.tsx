import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
	type ChartConfig,
	ChartContainer,
	ChartLegend,
	ChartLegendContent,
	ChartTooltip,
	ChartTooltipContent,
} from "#/components/ui/chart";
import { TeamTick, type TickProps } from "./chart-ticks";
import { moneyFormatter } from "./money-formatter";

const config = {
	spend: { label: "Spend", color: "var(--brand)" },
	budget: { label: "Budget", color: "color-mix(in oklab, var(--muted-foreground) 35%, transparent)" },
} satisfies ChartConfig;

const compactUsd = (n: number) => `$${Math.round(n / 1000)}k`;

/** Spend next to budget for each team, under the team's icon; redraws as budgets are edited. */
export function BudgetChart({
	data,
}: {
	data: { team: string; managerId: string; spend: number; budget: number }[];
}) {
	const ids = Object.fromEntries(data.map((d) => [d.team, d.managerId]));
	return (
		<ChartContainer config={config} className="aspect-auto h-72 w-full">
			<BarChart accessibilityLayer data={data} margin={{ left: 4, right: 8, top: 8 }}>
				<CartesianGrid vertical={false} />
				<XAxis
					dataKey="team"
					tickLine={false}
					axisLine={false}
					height={48}
					interval={0}
					tick={(t: TickProps) => <TeamTick {...t} ids={ids} />}
				/>
				<YAxis tickFormatter={compactUsd} tickLine={false} axisLine={false} width={52} />
				<ChartTooltip content={<ChartTooltipContent formatter={moneyFormatter()} />} />
				<ChartLegend content={<ChartLegendContent />} />
				<Bar
					dataKey="spend"
					name="Spend"
					fill="var(--color-spend)"
					radius={6}
					maxBarSize={28}
					isAnimationActive={false}
				/>
				<Bar
					dataKey="budget"
					name="Budget"
					fill="var(--color-budget)"
					radius={6}
					maxBarSize={28}
					isAnimationActive={false}
				/>
			</BarChart>
		</ChartContainer>
	);
}
