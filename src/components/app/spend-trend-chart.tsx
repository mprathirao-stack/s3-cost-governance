import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "#/components/ui/chart";
import { moneyFormatter } from "./money-formatter";

const config = { spend: { label: "S3 spend", color: "var(--brand)" } } satisfies ChartConfig;

const compactUsd = (n: number) => `$${Math.round(n / 1000)}k`;

/** Org spend month by month; the last point is the live roll-up. */
export function SpendTrendChart({ data }: { data: { month: string; spend: number }[] }) {
	return (
		<ChartContainer config={config} className="aspect-auto h-80 w-full">
			<AreaChart accessibilityLayer data={data} margin={{ left: 4, right: 12, top: 8 }}>
				<defs>
					<linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
						<stop offset="5%" stopColor="var(--color-spend)" stopOpacity={0.25} />
						<stop offset="95%" stopColor="var(--color-spend)" stopOpacity={0.02} />
					</linearGradient>
				</defs>
				<CartesianGrid vertical={false} />
				<XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
				<YAxis tickFormatter={compactUsd} tickLine={false} axisLine={false} width={52} domain={[0, "auto"]} />
				<ChartTooltip content={<ChartTooltipContent formatter={moneyFormatter()} />} />
				<Area
					isAnimationActive={false}
					dataKey="spend"
					name="S3 spend"
					type="monotone"
					stroke="var(--color-spend)"
					strokeWidth={2}
					fill="url(#spendFill)"
					dot={{ r: 3, fill: "var(--color-spend)" }}
				/>
			</AreaChart>
		</ChartContainer>
	);
}
