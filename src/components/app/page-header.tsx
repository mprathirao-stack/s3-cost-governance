import type { ReactNode } from "react";

/**
 * Where you are, the page title and a short lead, with room on the right for a status or an
 * action. App-sized, not landing-page-sized: the numbers below are what should stand out.
 */
export function PageHeader({
	eyebrow,
	title,
	lead,
	aside,
}: {
	/** Where this page sits ("Team · Data Platform"), in small quiet text above the title. */
	eyebrow: string;
	title: ReactNode;
	lead?: ReactNode;
	aside?: ReactNode;
}) {
	return (
		<div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
			<div className="max-w-3xl">
				<p className="text-[13px] text-muted-foreground">{eyebrow}</p>
				{/* tabIndex -1: focusable from code (after a button disappears), not by Tab */}
				<h1
					tabIndex={-1}
					className="mt-1 text-balance font-semibold text-3xl tracking-[-0.02em] focus:outline-none md:text-[2.125rem] md:leading-tight"
				>
					{title}
				</h1>
				{lead && <p className="mt-2 text-[15px] text-muted-foreground leading-relaxed">{lead}</p>}
			</div>
			{aside && <div className="shrink-0">{aside}</div>}
		</div>
	);
}
