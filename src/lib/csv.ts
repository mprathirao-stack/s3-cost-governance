import type { Approval, Portfolio } from "./model";
import { ownerOf } from "./rules";
import { approvalTypeLabel } from "./tones";

type Cell = string | number;

/**
 * One CSV cell. Text that starts with = + - @ is prefixed with ' so a spreadsheet shows it
 * instead of running it as a formula; cells with commas, quotes or line breaks are quoted.
 */
const cell = (value: Cell) => {
	if (typeof value === "number") return String(value);
	const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
	return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

/** A CSV file (RFC 4180: comma-separated, CRLF line ends) from a header and rows. */
export const toCsv = (header: string[], rows: Cell[][]) =>
	[header, ...rows].map((row) => `${row.map(cell).join(",")}\r\n`).join("");

/** Cleanup requests as a CSV a finance or FinOps team can open in a spreadsheet. */
export const approvalsCsv = (p: Portfolio, approvals: Approval[]) =>
	toCsv(
		[
			"request_id",
			"dataset",
			"s3_path",
			"owner",
			"manager",
			"team",
			"type",
			"proposed_change",
			"estimated_monthly_savings_usd",
			"status",
			"raised",
			"decisions",
		],
		approvals.map((a) => {
			const { dataset, employee, manager } = ownerOf(p, a.datasetId);
			return [
				a.id,
				dataset.name,
				dataset.s3Path,
				employee.name,
				manager.name,
				manager.team,
				approvalTypeLabel(a.type),
				a.proposedChange,
				a.estimatedSavings,
				a.status,
				a.createdAt,
				// The audit trail in one cell: "2026-06-22 Renee Castellanos (Manager) approved: reason; …"
				a.decisions
					.map((d) => `${d.on} ${d.by} (${d.role}) ${d.decision}${d.comment ? `: ${d.comment}` : ""}`)
					.join("; "),
			];
		}),
	);

/**
 * Rows of cells from CSV text (RFC 4180: quoted cells may hold commas, "" and line breaks).
 * Blank lines and a leading byte-order mark are skipped; an unclosed quote is an error.
 */
export const parseCsv = (text: string): string[][] => {
	const rows: string[][] = [];
	let row: string[] = [];
	let value = "";
	let quoted = false;
	const src = text.startsWith("﻿") ? text.slice(1) : text;
	const endRow = () => {
		row.push(value);
		if (row.length > 1 || row[0] !== "") rows.push(row);
		row = [];
		value = "";
	};
	for (let i = 0; i < src.length; i++) {
		const c = src[i];
		if (quoted) {
			if (c !== '"') value += c;
			else if (src[i + 1] === '"') {
				value += '"';
				i++;
			} else quoted = false;
		} else if (c === '"') quoted = true;
		else if (c === ",") {
			row.push(value);
			value = "";
		} else if (c === "\n") endRow();
		else if (c !== "\r") value += c;
	}
	if (quoted) throw new Error("A quoted cell is never closed, so the file is cut short or broken.");
	if (value !== "" || row.length > 0) endRow();
	return rows;
};
