import type { Dataset } from "#/lib/model";
import { NoteCard } from "./note-card";

/** For each forecasted dataset: how the forecast is doing, past notes, and a box to add one. */
export function ForecastNotes({ author, datasets }: { author: string; datasets: Dataset[] }) {
	if (datasets.length === 0) {
		return <p className="text-muted-foreground text-sm">No forecasted datasets yet.</p>;
	}
	return (
		<ul className="space-y-4">
			{datasets.map((d) => (
				<li key={d.id}>
					<NoteCard author={author} dataset={d} />
				</li>
			))}
		</ul>
	);
}
