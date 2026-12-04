import type { ReactNode } from "react";
import { Eyebrow } from "#/components/site/eyebrow";

/** Eyebrow, title and a short lead, with room on the right for a status or an action. */
export function PageHeader({
	eyebrow,
	title,
	lead,
	aside,
}: {
	eyebrow: string;
	title: ReactNode;
	lead?: ReactNode;
	aside?: ReactNode;
}) {
	return (
		<div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
			<div className="max-w-3xl">
				<Eyebrow>{eyebrow}</Eyebrow>
				{/* tabIndex -1: focusable from code (after a button disappears), not by Tab */}
				<h1
					tabIndex={-1}
					className="mt-3 text-balance focus:outline-none font-medium text-4xl leading-[1.05] tracking-tight md:text-5xl"
				>
					{title}
				</h1>
				{lead && <p className="mt-4 text-lg text-muted-foreground leading-relaxed">{lead}</p>}
			</div>
			{aside && <div className="shrink-0">{aside}</div>}
		</div>
	);
}
