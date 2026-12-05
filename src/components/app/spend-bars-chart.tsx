import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "#/components/ui/chart";
import { PersonTick, type TickProps } from "./chart-ticks";
import { moneyFormatter } from "./money-formatter";

const config = { spend: { label: "Spend", color: "var(--brand)" } } satisfies ChartConfig;

const NAME_WIDTH = 160;

const compactUsd = (n: number) => `$${Math.round(n / 1000)}k`;

/** One horizontal bar per person, each with their face; people over their own budget are drawn in red. */
export function SpendBarsChart({ data }: { data: { name: string; spend: number; over: boolean }[] }) {
	return (
		<ChartContainer
			config={config}
			className="aspect-auto w-full"
			style={{ height: Math.max(160, data.length * 44) }}
		>
			<BarChart accessibilityLayer data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
				<CartesianGrid horizontal={false} />
				<XAxis type="number" tickFormatter={compactUsd} tickLine={false} axisLine={false} />
				<YAxis
					type="category"
					dataKey="name"
					tickLine={false}
					axisLine={false}
					width={NAME_WIDTH}
					tick={(t: TickProps) => <PersonTick {...t} width={NAME_WIDTH} />}
				/>
				<ChartTooltip
					cursor={false}
					content={<ChartTooltipContent hideLabel formatter={moneyFormatter()} />}
				/>
				<Bar dataKey="spend" name="Spend" radius={6} maxBarSize={22} isAnimationActive={false}>
					{data.map((row) => (
						<Cell key={row.name} fill={row.over ? "var(--destructive)" : "var(--color-spend)"} />
					))}
				</Bar>
			</BarChart>
		</ChartContainer>
	);
}
