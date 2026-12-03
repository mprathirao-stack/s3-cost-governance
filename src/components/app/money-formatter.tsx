import type { ReactNode } from "react";
import { usd } from "#/lib/format";

/** A chart-tooltip row: a colour dot, the series name and the value in dollars (or another unit). */
export const moneyFormatter =
	(unit: (n: number) => string = usd) =>
	(value: unknown, name: unknown, item: { color?: string; payload?: { fill?: string } }): ReactNode => (
		<div className="flex w-full items-center justify-between gap-4">
			<span className="flex items-center gap-1.5 text-muted-foreground">
				<span
					aria-hidden="true"
					className="size-2.5 rounded-[2px]"
					style={{ background: item.payload?.fill ?? item.color }}
				/>
				{String(name)}
			</span>
			<span className="font-medium font-mono text-foreground tabular-nums">
				{typeof value === "number" ? unit(value) : String(value)}
			</span>
		</div>
	);
