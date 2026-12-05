import type { ReactNode } from "react";
import { cn } from "#/lib/utils";

/**
 * One number that matters, with what it means underneath. Put several in a <StatStrip>: one
 * ruled band, not a row of separate cards.
 */
export function StatStrip({ children }: { children: ReactNode }) {
	return (
		<div className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
			{children}
		</div>
	);
}

export function StatCard({
	label,
	value,
	children,
	emphasis,
}: {
	label: string;
	value: ReactNode;
	children?: ReactNode;
	emphasis?: "critical" | "brand";
}) {
	return (
		<div className="bg-card p-5">
			<p className="text-[13px] text-muted-foreground">{label}</p>
			<p
				className={cn(
					"mt-1.5 font-semibold text-[1.75rem] tabular-nums tracking-[-0.02em]",
					emphasis === "critical" && "text-destructive",
					emphasis === "brand" && "text-brand",
				)}
			>
				{value}
			</p>
			{children && <div className="mt-2 text-[13px] text-muted-foreground">{children}</div>}
		</div>
	);
}
