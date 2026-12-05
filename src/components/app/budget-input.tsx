import { useForm } from "@tanstack/react-form";
import { useId } from "react";
import { z } from "zod";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { errorText } from "#/lib/form-errors";
import { useDemo } from "./demo";
import { FieldError } from "./field-error";

const Budget = z
	.number({ error: "Enter an amount in dollars." })
	.nonnegative("A budget can't be negative.")
	.max(10_000_000, "That's more than this demo allows.");

/** What's typed in the box: text, checked as a dollar amount. */
const BudgetField = z.string().trim().min(1, "Enter an amount in dollars.").transform(Number).pipe(Budget);

/**
 * One editable budget. TanStack Form checks each keystroke with the zod schema; a listener applies
 * the amount only when it's valid, so an invalid one says why and changes nothing.
 */
export function BudgetInput({
	managerId,
	label,
	value,
}: {
	managerId: string;
	label: string;
	value: number;
}) {
	const { setBudget } = useDemo();
	const id = useId();
	const form = useForm({ defaultValues: { budget: String(value) } });

	return (
		<form.Field
			name="budget"
			validators={{ onChange: BudgetField }}
			listeners={{
				onChange: ({ value: text }) => {
					const parsed = BudgetField.safeParse(text);
					if (parsed.success) setBudget(managerId, parsed.data);
				},
			}}
		>
			{(field) => {
				const message = errorText(field.state.meta.errors);
				return (
					<div>
						<Label htmlFor={id} className="sr-only">
							{label}
						</Label>
						<div className="relative w-36">
							<span
								aria-hidden="true"
								className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-muted-foreground text-sm"
							>
								$
							</span>
							<Input
								id={id}
								name={field.name}
								type="number"
								inputMode="numeric"
								min={0}
								step={1000}
								value={field.state.value}
								onBlur={field.handleBlur}
								onChange={(e) => field.handleChange(e.target.value)}
								className="pl-6 tabular-nums"
								aria-invalid={message ? true : undefined}
								aria-describedby={message ? `${id}-error` : undefined}
							/>
						</div>
						<FieldError id={`${id}-error`} message={message} className="mt-1" />
					</div>
				);
			}}
		</form.Field>
	);
}
