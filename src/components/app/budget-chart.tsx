import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
	type ChartConfig,
	ChartContainer,
	ChartLegend,
	ChartLegendContent,
	ChartTooltip,
	ChartTooltipContent,
} from "#/components/ui/chart";
import { moneyFormatter } from "./money-formatter";

const config = {
	spend: { label: "Spend", color: "var(--brand)" },
	budget: { label: "Budget", color: "var(--chart-2)" },
} satisfies ChartConfig;

const compactUsd = (n: number) => `$${Math.round(n / 1000)}k`;

/** Spend next to budget for each team; redraws as budgets are edited. */
export function BudgetChart({ data }: { data: { team: string; spend: number; budget: number }[] }) {
	return (
		<ChartContainer config={config} className="aspect-auto h-72 w-full">
			<BarChart accessibilityLayer data={data} margin={{ left: 4, right: 8, top: 8 }}>
				<CartesianGrid vertical={false} />
				<XAxis dataKey="team" tickLine={false} axisLine={false} tickMargin={8} />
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
