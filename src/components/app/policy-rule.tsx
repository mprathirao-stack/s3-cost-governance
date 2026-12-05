import { useId, useState } from "react";
import { z } from "zod";
import { Input } from "#/components/ui/input";
import { cn } from "#/lib/utils";

export type RuleUnit = "days" | "usd" | "percent";

const Whole = z.coerce
	.number({ error: "Enter a number." })
	.int("Use a whole number.")
	.min(1, "Use at least 1.")
	.max(100_000_000, "That's too big.");

/**
 * One policy line written as a sentence with the number inside it, and what it does to the data
 * right now. Valid edits apply as you type; an invalid one shows why and changes nothing.
 */
export function PolicyRule({
	before,
	after,
	value,
	unit,
	onChange,
	effect,
	label,
}: {
	before: string;
	after: string;
	/** The stored value: days, dollars, or a share (0.25 for 25%). */
	value: number;
	unit: RuleUnit;
	/** Apply a parsed value; throw with a plain message if it breaks a rule. */
	onChange: (value: number) => void;
	effect: string;
	/** The input's name for screen readers and tests. */
	label: string;
}) {
	const shown = unit === "percent" ? Math.round(value * 100) : value;
	const [text, setText] = useState(String(shown));
	const [error, setError] = useState<string | null>(null);
	const id = useId();

	return (
		<div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between md:gap-6">
			<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]">
				<span>{before}</span>
				<span className="inline-flex items-center gap-1">
					{unit === "usd" && <span aria-hidden="true">$</span>}
					<Input
						id={id}
						aria-label={label}
						inputMode="numeric"
						value={text}
						onChange={(e) => {
							setText(e.target.value);
							const parsed = Whole.safeParse(e.target.value.replaceAll(",", ""));
							if (!parsed.success) {
								setError(parsed.error.issues[0]?.message ?? "Check the number.");
								return;
							}
							try {
								onChange(unit === "percent" ? parsed.data / 100 : parsed.data);
								setError(null);
							} catch (err) {
								setError(err instanceof Error ? err.message : "That value can't be used.");
							}
						}}
						className={cn("h-8 w-24 text-center tabular-nums", unit === "usd" && "w-28")}
						aria-invalid={error ? true : undefined}
						aria-describedby={error ? `${id}-error` : `${id}-effect`}
					/>
					{unit === "percent" && <span aria-hidden="true">%</span>}
				</span>
				<span>{after}</span>
				{error && (
					<p id={`${id}-error`} role="alert" className="w-full text-destructive text-sm">
						{error}
					</p>
				)}
			</div>
			<p id={`${id}-effect`} className="shrink-0 text-muted-foreground text-sm md:text-right">
				{effect}
			</p>
		</div>
	);
}
