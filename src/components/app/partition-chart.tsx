import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "#/components/ui/chart";
import { tb } from "#/lib/format";
import { moneyFormatter } from "./money-formatter";

const config = { sizeTb: { label: "Size", color: "var(--chart-5)" } } satisfies ChartConfig;

/** Data by how long since it was last read; the oldest bucket (the cleanup candidate) is red. */
export function PartitionChart({ bins }: { bins: { range: string; sizeTb: number }[] }) {
	return (
		<ChartContainer config={config} className="aspect-auto h-56 w-full">
			<BarChart accessibilityLayer data={bins} margin={{ left: 4, right: 8, top: 8 }}>
				<CartesianGrid vertical={false} />
				<XAxis dataKey="range" tickLine={false} axisLine={false} tickMargin={8} />
				<YAxis tickFormatter={(n: number) => `${n} TB`} tickLine={false} axisLine={false} width={52} />
				<ChartTooltip cursor={false} content={<ChartTooltipContent formatter={moneyFormatter(tb)} />} />
				<Bar dataKey="sizeTb" name="Size" radius={6} maxBarSize={48} isAnimationActive={false}>
					{bins.map((b, i) => (
						<Cell key={b.range} fill={i === bins.length - 1 ? "var(--destructive)" : "var(--color-sizeTb)"} />
					))}
				</Bar>
			</BarChart>
		</ChartContainer>
	);
}
