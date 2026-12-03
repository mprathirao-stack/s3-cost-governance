import type { ReactNode } from "react";
import { cn } from "#/lib/utils";

/** A titled card that holds a chart, a list or a table. */
export function Panel({
	title,
	description,
	action,
	children,
	className,
	flush,
}: {
	title: string;
	description?: ReactNode;
	action?: ReactNode;
	children: ReactNode;
	className?: string;
	/** Let a table run edge to edge. */
	flush?: boolean;
}) {
	return (
		<section className={cn("rounded-3xl border bg-card shadow-sm", className)}>
			<header className="flex items-start justify-between gap-4 px-6 pt-6">
				<div>
					<h2 className="font-semibold text-lg tracking-tight">{title}</h2>
					{description && <p className="mt-1 text-muted-foreground text-sm">{description}</p>}
				</div>
				{action}
			</header>
			<div className={cn(flush ? "mt-4 pb-2" : "p-6 pt-4")}>{children}</div>
		</section>
	);
}
