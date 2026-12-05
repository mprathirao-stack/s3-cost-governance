import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";
import { useId, useState } from "react";
import { z } from "zod";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { errorText } from "#/lib/form-errors";
import { usd } from "#/lib/format";
import type { Dataset } from "#/lib/model";
import { estimateRetentionSavings } from "#/lib/rules";
import { useDemo } from "./demo";
import { FieldError } from "./field-error";

const RetentionDays = z
	.number({ error: "Enter a number of days." })
	.int("Use a whole number of days.")
	.min(1, "Keep at least 1 day.");

/** What's typed in the box: text, checked as a whole number of days. */
const DaysField = z.string().trim().min(1, "Enter a number of days.").transform(Number).pipe(RetentionDays);

/**
 * The owner's form: pick a shorter retention, see the estimated saving, send it for approval.
 * TanStack Form holds the field; the zod schema checks it as you type (once you've touched it) and
 * again on submit. The rules can still refuse (not shorter than today), and that shows the same way.
 */
export function RetentionProposal({ dataset }: { dataset: Dataset }) {
	const { propose } = useDemo();
	const [sent, setSent] = useState(false);
	const [refused, setRefused] = useState<string | null>(null);
	const inputId = useId();

	const form = useForm({
		defaultValues: {
			days: String(Math.min(dataset.suggestedRetentionDays, dataset.currentRetentionDays - 1)),
		},
		onSubmit: ({ value }) => {
			try {
				propose(dataset.id, DaysField.parse(value.days));
				setRefused(null);
				setSent(true);
			} catch (err) {
				setSent(false);
				setRefused(err instanceof Error ? err.message : "That request couldn't be sent.");
			}
		},
	});

	return (
		<form
			noValidate
			className="space-y-4"
			onSubmit={(e) => {
				e.preventDefault();
				setSent(false);
				// handleSubmit validates and calls onSubmit; it reports problems through the form state.
				void form.handleSubmit();
			}}
		>
			<form.Field name="days" validators={{ onChange: DaysField, onSubmit: DaysField }}>
				{(field) => {
					const fieldError = errorText(field.state.meta.errors);
					const message = fieldError ?? refused ?? undefined;
					const parsed = DaysField.safeParse(field.state.value);
					const preview = parsed.success ? estimateRetentionSavings(dataset, parsed.data) : 0;
					return (
						<>
							<div className="flex flex-wrap items-end gap-4">
								<div className="space-y-1.5">
									<Label htmlFor={inputId}>New retention (days)</Label>
									<Input
										id={inputId}
										name={field.name}
										type="number"
										inputMode="numeric"
										min={1}
										max={dataset.currentRetentionDays - 1}
										value={field.state.value}
										onBlur={field.handleBlur}
										onChange={(e) => {
											field.handleChange(e.target.value);
											setSent(false);
											setRefused(null);
										}}
										className="w-36 tabular-nums"
										aria-invalid={message ? true : undefined}
										aria-describedby={message ? `${inputId}-error` : undefined}
									/>
								</div>
								<p className="pb-2 text-muted-foreground text-sm">
									Now {dataset.currentRetentionDays} days · estimated saving{" "}
									<span className="font-semibold text-brand tabular-nums">{usd(preview)}/mo</span>
								</p>
							</div>
							<form.Subscribe selector={(s) => s.isSubmitting}>
								{(submitting) => (
									<Button type="submit" disabled={submitting}>
										Send for approval
									</Button>
								)}
							</form.Subscribe>
							<FieldError id={`${inputId}-error`} message={message} className="text-sm" />
						</>
					);
				}}
			</form.Field>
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
