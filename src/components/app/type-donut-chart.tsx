import { Pie, PieChart } from "recharts";
import {
	type ChartConfig,
	ChartContainer,
	ChartLegend,
	ChartLegendContent,
	ChartTooltip,
	ChartTooltipContent,
} from "#/components/ui/chart";
import type { DatasetType } from "#/lib/model";
import { moneyFormatter } from "./money-formatter";

/** Each dataset type keeps one colour everywhere; keys are CSS-safe (no spaces). */
const TYPES: Record<DatasetType, { key: string; color: string }> = {
	"Raw logs": { key: "rawLogs", color: "var(--chart-5)" },
	Analytics: { key: "analytics", color: "var(--chart-1)" },
	Backups: { key: "backups", color: "var(--chart-3)" },
};

const config = Object.fromEntries(
	Object.entries(TYPES).map(([label, { key, color }]) => [key, { label, color }]),
) satisfies ChartConfig;

/** Spend split by dataset type. */
export function TypeDonutChart({ data }: { data: { type: DatasetType; spend: number }[] }) {
	const rows = data.map((d) => ({
		key: TYPES[d.type].key,
		label: d.type,
		spend: d.spend,
		fill: `var(--color-${TYPES[d.type].key})`,
	}));
	return (
		<ChartContainer config={config} className="mx-auto aspect-square h-64">
			<PieChart>
				<ChartTooltip
					content={<ChartTooltipContent hideLabel nameKey="key" formatter={moneyFormatter()} />}
				/>
				<Pie
					data={rows}
					dataKey="spend"
					nameKey="label"
					innerRadius={58}
					strokeWidth={4}
					stroke="var(--card)"
					isAnimationActive={false}
				/>
				<ChartLegend content={<ChartLegendContent nameKey="key" />} className="flex-wrap gap-x-4" />
			</PieChart>
		</ChartContainer>
	);
}
