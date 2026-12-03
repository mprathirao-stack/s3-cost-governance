import { useId, useState } from "react";
import { z } from "zod";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useDemo } from "./demo";

const Budget = z.coerce
	.number({ error: "Enter an amount in dollars." })
	.nonnegative("A budget can't be negative.")
	.max(10_000_000, "That's more than this demo allows.");

/** One editable budget: valid amounts apply as you type, invalid ones say why and change nothing. */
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
	const [text, setText] = useState(String(value));
	const [error, setError] = useState<string | null>(null);
	const id = useId();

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
					type="number"
					inputMode="numeric"
					min={0}
					step={1000}
					value={text}
					className="pl-6 tabular-nums"
					aria-invalid={error ? true : undefined}
					aria-describedby={error ? `${id}-error` : undefined}
					onChange={(e) => {
						setText(e.target.value);
						const parsed = Budget.safeParse(e.target.value === "" ? Number.NaN : e.target.value);
						if (parsed.success) {
							setBudget(managerId, parsed.data);
							setError(null);
						} else {
							setError(parsed.error.issues[0]?.message ?? "Check the amount.");
						}
					}}
				/>
			</div>
			{error && (
				<p id={`${id}-error`} role="alert" className="mt-1 text-destructive text-xs">
					{error}
				</p>
			)}
		</div>
	);
}
