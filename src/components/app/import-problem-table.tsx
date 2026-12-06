import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import type { ImportProblem } from "#/lib/aws-import";
import { usdCents } from "#/lib/format";

/** Import lines that weren't charged to a dataset: which file, which line, and why. */
export function ImportProblemTable({ rows }: { rows: (ImportProblem & { file: string })[] }) {
	return (
		<div className="overflow-x-auto">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead className="pl-6">File</TableHead>
						<TableHead className="text-right">Line</TableHead>
						<TableHead>Resource</TableHead>
						<TableHead className="text-right">Amount</TableHead>
						<TableHead className="pr-6">Reason</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map((r) => (
						<TableRow key={`${r.file}-${r.line}`}>
							<TableCell className="pl-6">{r.file}</TableCell>
							<TableCell className="text-right tabular-nums">{r.line}</TableCell>
							<TableCell className="max-w-64 truncate font-mono text-xs" title={r.resource}>
								{r.resource || "—"}
							</TableCell>
							<TableCell className="text-right tabular-nums">
								{r.cents === null ? "—" : usdCents(r.cents)}
							</TableCell>
							<TableCell className="min-w-72 whitespace-normal pr-6">{r.reason}</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}
