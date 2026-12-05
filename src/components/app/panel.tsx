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
		<section className={cn("rounded-xl border bg-card", className)}>
			<header className="flex items-start justify-between gap-4 border-b px-5 py-3.5">
				<div>
					<h2 className="font-semibold text-[15px]">{title}</h2>
					{description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
				</div>
				{action}
			</header>
			<div className={cn(flush ? "pb-1" : "p-5")}>{children}</div>
		</section>
	);
}
