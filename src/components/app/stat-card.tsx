import type { ReactNode } from "react";
import { cn } from "#/lib/utils";

/** One number that matters, with what it means underneath. */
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
		<div className="rounded-3xl border bg-card p-6 shadow-sm">
			<p className="font-semibold text-[13px] text-muted-foreground">{label}</p>
			<p
				className={cn(
					"mt-2 font-semibold text-3xl tabular-nums tracking-tight",
					emphasis === "critical" && "text-destructive",
					emphasis === "brand" && "text-brand",
				)}
			>
				{value}
			</p>
			{children && <div className="mt-3 text-muted-foreground text-sm">{children}</div>}
		</div>
	);
}
