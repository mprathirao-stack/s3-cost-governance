/** Whole US dollars with thousands separators: 12345.6 → "$12,346"; negatives keep their sign. */
export const usd = (n: number) => `${n < 0 ? "-" : ""}$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;

/** A signed difference: +$1,200 or -$300. */
export const signedUsd = (n: number) => (n > 0 ? `+${usd(n)}` : usd(n));

/** Terabytes with at most one decimal: 42.14 → "42.1 TB". */
export const tb = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })} TB`;

/** "Today", "Yesterday", otherwise "N days ago". */
export const daysAgo = (n: number) => (n <= 0 ? "Today" : n === 1 ? "Yesterday" : `${n} days ago`);

/** A whole percentage: 0.415 → "42%". */
export const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

/** Dollars and cents from whole cents, for totals that must reconcile: 41237 → "$412.37". */
export const usdCents = (cents: number) =>
	`${cents < 0 ? "-" : ""}$${(Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
