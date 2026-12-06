/** Save text as a file: the browser downloads it from a temporary in-memory address. */
export function downloadCsv(filename: string, csv: string) {
	const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	link.click();
	// Free the memory once the browser has started the download.
	setTimeout(() => URL.revokeObjectURL(url), 0);
}
