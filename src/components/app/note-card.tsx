import { useId, useState } from "react";
import { z } from "zod";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import type { Dataset } from "#/lib/model";
import { datasetInsight } from "#/lib/rules";
import { useDemo } from "./demo";
import { ToneBadge } from "./tone-badge";

const NoteText = z.string().trim().min(1, "Write a note first.").max(500, "Keep notes under 500 characters.");

/** One forecasted dataset: its forecast status, past notes, and a box to add a note. */
export function NoteCard({ author, dataset }: { author: string; dataset: Dataset }) {
	const { portfolio, addNote } = useDemo();
	const [text, setText] = useState("");
	const [error, setError] = useState<string | null>(null);
	const inputId = useId();
	const insight = datasetInsight(portfolio, dataset);

	return (
		<div className="rounded-2xl border p-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<span className="font-medium">{dataset.name}</span>
				<ToneBadge tone={insight.tone} label={insight.label} />
			</div>
			<p className="mt-1 text-muted-foreground text-xs">{insight.detail}</p>
			<ul className="mt-3 space-y-1.5 text-sm">
				{dataset.reviewNotes.map((n) => (
					<li key={`${n.date}-${n.note}`}>
						<span className="font-medium">{n.author}</span>{" "}
						<span className="text-muted-foreground text-xs">({n.date})</span>: {n.note}
					</li>
				))}
				{dataset.reviewNotes.length === 0 && (
					<li className="text-muted-foreground text-xs">No review notes yet.</li>
				)}
			</ul>
			<form
				className="mt-3 flex gap-2"
				onSubmit={(e) => {
					e.preventDefault();
					const parsed = NoteText.safeParse(text);
					if (!parsed.success) {
						setError(parsed.error.issues[0]?.message ?? "That note can't be saved.");
						return;
					}
					addNote(dataset.id, { author, date: portfolio.asOf, note: parsed.data });
					setText("");
					setError(null);
				}}
			>
				<Label htmlFor={inputId} className="sr-only">
					Review note for {dataset.name}
				</Label>
				<Input
					id={inputId}
					value={text}
					onChange={(e) => setText(e.target.value)}
					placeholder="Add a review note…"
					aria-invalid={error ? true : undefined}
					aria-describedby={error ? `${inputId}-error` : undefined}
				/>
				<Button type="submit" size="sm" className="h-9 rounded-full px-4">
					Add note
				</Button>
			</form>
			{error && (
				<p id={`${inputId}-error`} role="alert" className="mt-1.5 text-destructive text-xs">
					{error}
				</p>
			)}
		</div>
	);
}
