import { Progress } from "#/components/ui/progress";
import { usd } from "#/lib/format";
import { cn } from "#/lib/utils";

/** "$X of $Y" with a bar; the bar turns red past 100% and the words say "over" too. */
export function BudgetMeter({
	spend,
	budget,
	className,
}: {
	spend: number;
	budget: number;
	className?: string;
}) {
	const used = budget > 0 ? spend / budget : spend > 0 ? Number.POSITIVE_INFINITY : 0;
	const over = spend > budget;
	return (
		<div className={cn("min-w-36 space-y-1.5", className)}>
			<div className="flex items-baseline justify-between gap-3 text-xs tabular-nums">
				<span>
					<span className="font-medium">{usd(spend)}</span>
					<span className="text-muted-foreground"> of {usd(budget)}</span>
				</span>
				<span className={cn("font-medium", over ? "text-destructive" : "text-muted-foreground")}>
					{Number.isFinite(used) ? `${Math.round(used * 100)}%` : "no budget"}
				</span>
			</div>
			<Progress
				aria-label={`${usd(spend)} of ${usd(budget)} budget used${over ? ", over budget" : ""}`}
				value={Math.min(100, used * 100)}
				className={cn(
					"h-1.5 bg-muted",
					over
						? "[&>[data-slot=progress-indicator]]:bg-destructive"
						: "[&>[data-slot=progress-indicator]]:bg-brand",
				)}
			/>
		</div>
	);
}
