import { CircleAlert, CircleCheck, Clock, TriangleAlert } from "lucide-react";
import type { Tone } from "#/lib/rules";
import { cn } from "#/lib/utils";

const STYLES: Record<Tone, string> = {
	critical: "border-destructive/40 bg-destructive/10 text-foreground [&>svg]:text-destructive",
	warning: "border-chart-3/60 bg-chart-3/15 text-foreground [&>svg]:text-chart-3",
	good: "border-brand/40 bg-brand/10 text-foreground [&>svg]:text-brand",
	neutral: "border-border bg-muted text-muted-foreground",
};

const ICONS = { critical: TriangleAlert, warning: CircleAlert, good: CircleCheck, neutral: Clock };

/** A status pill: always an icon and a word, never colour alone. Text stays dark for contrast. */
export function ToneBadge({ tone, label, className }: { tone: Tone; label: string; className?: string }) {
	const Icon = ICONS[tone];
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 font-medium text-xs",
				STYLES[tone],
				className,
			)}
		>
			<Icon aria-hidden="true" className="size-3.5" />
			{label}
		</span>
	);
}
