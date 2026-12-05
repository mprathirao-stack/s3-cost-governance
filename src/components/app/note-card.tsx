import { useForm } from "@tanstack/react-form";
import { useId } from "react";
import { z } from "zod";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { errorText } from "#/lib/form-errors";
import type { Dataset } from "#/lib/model";
import { datasetInsight } from "#/lib/rules";
import { useDemo } from "./demo";
import { FieldError } from "./field-error";
import { PersonChip } from "./person-chip";
import { ToneBadge } from "./tone-badge";

const NoteText = z.string().trim().min(1, "Write a note first.").max(500, "Keep notes under 500 characters.");

/** One forecasted dataset: its forecast status, past notes, and a box to add a note. */
export function NoteCard({ author, dataset }: { author: string; dataset: Dataset }) {
	const { portfolio, addNote } = useDemo();
	const inputId = useId();
	const form = useForm({
		defaultValues: { note: "" },
		onSubmit: ({ value, formApi }) => {
			addNote(dataset.id, { author, date: portfolio.asOf, note: NoteText.parse(value.note) });
			formApi.reset();
		},
	});
	const insight = datasetInsight(portfolio, dataset);

	return (
		<div className="rounded-lg border p-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<span className="font-medium">{dataset.name}</span>
				<ToneBadge tone={insight.tone} label={insight.label} />
			</div>
			<p className="mt-1 text-muted-foreground text-xs">{insight.detail}</p>
			<ul className="mt-3 space-y-1.5 text-sm">
				{dataset.reviewNotes.map((n) => (
					<li key={`${n.date}-${n.note}`}>
						<span className="font-medium">
							<PersonChip name={n.author} size="xs" />
						</span>{" "}
						<span className="text-muted-foreground text-xs">({n.date})</span>: {n.note}
					</li>
				))}
				{dataset.reviewNotes.length === 0 && (
					<li className="text-muted-foreground text-xs">No review notes yet.</li>
				)}
			</ul>
			<form
				noValidate
				onSubmit={(e) => {
					e.preventDefault();
					void form.handleSubmit();
				}}
			>
				{/* Checked only when you submit: an empty box isn't an error until you try to save it. */}
				<form.Field name="note" validators={{ onSubmit: NoteText }}>
					{(field) => {
						const message = errorText(field.state.meta.errors);
						return (
							<>
								<div className="mt-3 flex gap-2">
									<Label htmlFor={inputId} className="sr-only">
										Review note for {dataset.name}
									</Label>
									<Input
										id={inputId}
										name={field.name}
										value={field.state.value}
										onBlur={field.handleBlur}
										onChange={(e) => field.handleChange(e.target.value)}
										placeholder="Add a review note…"
										aria-invalid={message ? true : undefined}
										aria-describedby={message ? `${inputId}-error` : undefined}
									/>
									<Button type="submit" size="sm" className="h-9 px-4">
										Add note
									</Button>
								</div>
								<FieldError id={`${inputId}-error`} message={message} className="mt-1.5" />
							</>
						);
					}}
				</form.Field>
			</form>
		</div>
	);
}
