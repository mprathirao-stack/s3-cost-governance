import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "#/components/ui/chart";
import { tb } from "#/lib/format";
import type { StorageClass } from "#/lib/model";
import { TIER_COLOR } from "#/lib/tones";
import { moneyFormatter } from "./money-formatter";
import { TierSwatch } from "./tier-swatch";

const config = { sizeTb: { label: "Size", color: "var(--tier-standard)" } } satisfies ChartConfig;

/**
 * Data by how long since it was last read, each bar in the colour of the storage class the policy
 * puts data of that age in: warm cyan for Standard down to deep navy for Glacier.
 */
export function PartitionChart({ bins }: { bins: { range: string; sizeTb: number; tier: StorageClass }[] }) {
	const tiers = [...new Set(bins.map((b) => b.tier))];
	return (
		<div>
			<ChartContainer config={config} className="aspect-auto h-56 w-full">
				<BarChart accessibilityLayer data={bins} margin={{ left: 4, right: 8, top: 8 }}>
					<CartesianGrid vertical={false} />
					<XAxis dataKey="range" tickLine={false} axisLine={false} tickMargin={8} />
					<YAxis tickFormatter={(n: number) => `${n} TB`} tickLine={false} axisLine={false} width={52} />
					<ChartTooltip cursor={false} content={<ChartTooltipContent formatter={moneyFormatter(tb)} />} />
					<Bar dataKey="sizeTb" name="Size" radius={4} maxBarSize={48} isAnimationActive={false}>
						{bins.map((b) => (
							<Cell key={b.range} fill={TIER_COLOR[b.tier]} />
						))}
					</Bar>
				</BarChart>
			</ChartContainer>
			<ul
				aria-label="Where the policy puts data of each age"
				className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground text-xs"
			>
				{tiers.map((t) => (
					<li key={t} className="inline-flex items-center gap-1.5">
						<TierSwatch tier={t} />
						{t}
					</li>
				))}
			</ul>
		</div>
	);
}
