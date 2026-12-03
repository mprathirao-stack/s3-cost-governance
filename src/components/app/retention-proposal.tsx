import { Link } from "@tanstack/react-router";
import { useId, useState } from "react";
import { z } from "zod";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { usd } from "#/lib/format";
import type { Dataset } from "#/lib/model";
import { estimateRetentionSavings } from "#/lib/rules";
import { useDemo } from "./demo";

const RetentionDays = z.coerce
	.number({ error: "Enter a number of days." })
	.int("Use a whole number of days.")
	.min(1, "Keep at least 1 day.");

/** The owner's form: pick a shorter retention, see the estimated saving, send it for approval. */
export function RetentionProposal({ dataset }: { dataset: Dataset }) {
	const { propose } = useDemo();
	const [days, setDays] = useState(
		String(Math.min(dataset.suggestedRetentionDays, dataset.currentRetentionDays - 1)),
	);
	const [error, setError] = useState<string | null>(null);
	const [sent, setSent] = useState(false);
	const inputId = useId();

	const parsed = RetentionDays.safeParse(days);
	const preview = parsed.success ? estimateRetentionSavings(dataset, parsed.data) : 0;

	return (
		<form
			noValidate
			className="space-y-4"
			onSubmit={(e) => {
				e.preventDefault();
				setSent(false);
				if (!parsed.success) {
					setError(parsed.error.issues[0]?.message ?? "Check the number of days.");
					return;
				}
				try {
					propose(dataset.id, parsed.data);
					setError(null);
					setSent(true);
				} catch (err) {
					setError(err instanceof Error ? err.message : "That request couldn't be sent.");
				}
			}}
		>
			<div className="flex flex-wrap items-end gap-4">
				<div className="space-y-1.5">
					<Label htmlFor={inputId}>New retention (days)</Label>
					<Input
						id={inputId}
						type="number"
						inputMode="numeric"
						min={1}
						max={dataset.currentRetentionDays - 1}
						value={days}
						onChange={(e) => {
							setDays(e.target.value);
							setSent(false);
						}}
						className="w-36 tabular-nums"
						aria-invalid={error ? true : undefined}
						aria-describedby={error ? `${inputId}-error` : undefined}
					/>
				</div>
				<p className="pb-2 text-muted-foreground text-sm">
					Now {dataset.currentRetentionDays} days · estimated saving{" "}
					<span className="font-semibold text-brand tabular-nums">{usd(preview)}/mo</span>
				</p>
			</div>
			<Button type="submit" className="rounded-full px-5">
				Send for approval
			</Button>
			{error && (
				<p id={`${inputId}-error`} role="alert" className="text-destructive text-sm">
					{error}
				</p>
			)}
			{sent && (
				<p role="status" className="text-sm">
					Sent. It's waiting in the{" "}
					<Link
						to="/approvals"
						search={{ status: "pending" }}
						className="font-medium text-brand hover:underline"
					>
						approvals queue
					</Link>
					.
				</p>
			)}
		</form>
	);
}
