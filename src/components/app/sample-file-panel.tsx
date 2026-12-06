import { Download, FileText } from "lucide-react";
import { Panel } from "#/components/app/panel";
import { Button } from "#/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { parseCsv } from "#/lib/csv";

/** The first rows of a mock file, a few columns wide, with links to the whole thing. */
export function SampleFilePanel({
	title,
	description,
	sample,
	columns,
}: {
	title: string;
	description: string;
	sample: { file: string; text: string };
	columns: [column: string, label: string][];
}) {
	const [header = [], ...rows] = parseCsv(sample.text);
	const shown = rows.slice(0, 5);
	const href = `/sample/${sample.file}`;
	return (
		<Panel title={title} description={description} flush>
			<div className="overflow-x-auto">
				<Table>
					<TableHeader>
						<TableRow>
							{columns.map(([column, label], i) => (
								<TableHead key={column} className={i === 0 ? "pl-5" : undefined} title={column}>
									{label}
								</TableHead>
							))}
						</TableRow>
					</TableHeader>
					<TableBody>
						{shown.map((row, r) => (
							// Rows of a fixed file never reorder, so the position is a stable key.
							// biome-ignore lint/suspicious/noArrayIndexKey: preview rows of a static file
							<TableRow key={r}>
								{columns.map(([column], i) => (
									<TableCell
										key={column}
										className={`max-w-56 truncate font-mono text-xs ${i === 0 ? "pl-5" : ""}`}
									>
										{row[header.indexOf(column)] ?? ""}
									</TableCell>
								))}
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			<div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-3 pb-3">
				<p className="text-[13px] text-muted-foreground">
					{shown.length} of {rows.length} rows and {columns.length} of {header.length} columns. The last rows
					hold the deliberate problems; open the file to see them all.
				</p>
				<div className="flex shrink-0 gap-2">
					<Button asChild variant="outline" size="sm">
						<a href={`/api/sample/${sample.file}`} target="_blank" rel="noreferrer">
							<FileText aria-hidden="true" />
							Open<span className="sr-only"> {title}</span>
						</a>
					</Button>
					<Button asChild variant="outline" size="sm">
						<a href={href} download>
							<Download aria-hidden="true" />
							Download<span className="sr-only"> {title}</span>
						</a>
					</Button>
				</div>
			</div>
		</Panel>
	);
}
