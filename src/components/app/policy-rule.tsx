import { useForm } from "@tanstack/react-form";
import { useId, useState } from "react";
import { z } from "zod";
import { Input } from "#/components/ui/input";
import { errorText } from "#/lib/form-errors";
import { cn } from "#/lib/utils";
import { FieldError } from "./field-error";

export type RuleUnit = "days" | "usd" | "percent";

const Whole = z
	.number({ error: "Enter a number." })
	.int("Use a whole number.")
	.min(1, "Use at least 1.")
	.max(100_000_000, "That's too big.");

/** What's typed in the box: text (commas allowed), checked as a whole number. */
const WholeField = z
	.string()
	.trim()
	.min(1, "Enter a number.")
	.transform((t) => Number(t.replaceAll(",", "")))
	.pipe(Whole);

/**
 * One policy line written as a sentence with the number inside it, and what it does to the data
 * right now. TanStack Form checks each edit with the zod schema; a valid one applies as you type,
 * and an invalid one, or one the policy's own rules refuse, shows why and changes nothing.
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
	const [refused, setRefused] = useState<string | null>(null);
	const id = useId();
	const form = useForm({ defaultValues: { value: String(shown) } });

	return (
		<form.Field
			name="value"
			validators={{ onChange: WholeField }}
			listeners={{
				onChange: ({ value: text }) => {
					const parsed = WholeField.safeParse(text);
					if (!parsed.success) return;
					try {
						onChange(unit === "percent" ? parsed.data / 100 : parsed.data);
						setRefused(null);
					} catch (err) {
						setRefused(err instanceof Error ? err.message : "That value can't be used.");
					}
				},
			}}
		>
			{(field) => {
				const message = errorText(field.state.meta.errors) ?? refused ?? undefined;
				return (
					<div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between md:gap-6">
						<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]">
							<span>{before}</span>
							<span className="inline-flex items-center gap-1">
								{unit === "usd" && <span aria-hidden="true">$</span>}
								<Input
									id={id}
									name={field.name}
									aria-label={label}
									inputMode="numeric"
									value={field.state.value}
									onBlur={field.handleBlur}
									onChange={(e) => {
										setRefused(null);
										field.handleChange(e.target.value);
									}}
									className={cn("h-8 w-24 text-center tabular-nums", unit === "usd" && "w-28")}
									aria-invalid={message ? true : undefined}
									aria-describedby={message ? `${id}-error` : `${id}-effect`}
								/>
								{unit === "percent" && <span aria-hidden="true">%</span>}
							</span>
							<span>{after}</span>
							<FieldError id={`${id}-error`} message={message} className="w-full text-sm" />
						</div>
						<p id={`${id}-effect`} className="shrink-0 text-muted-foreground text-sm md:text-right">
							{effect}
						</p>
					</div>
				);
			}}
		</form.Field>
	);
}
