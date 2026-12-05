import { Link } from "@tanstack/react-router";
import { percent, usd } from "#/lib/format";
import type { Portfolio } from "#/lib/model";
import { ownedSpend, ownershipCoverage, unownedSpend } from "#/lib/rules";

/** How much of the bill has an owner: the first thing that has to be true before anything else works. */
export function CoverageCard({ portfolio: p }: { portfolio: Portfolio }) {
	const coverage = ownershipCoverage(p);
	const rows = [
		{ label: "With an owner", amount: ownedSpend(p), share: coverage, bar: "bg-brand" },
		{ label: "No owner", amount: unownedSpend(p), share: 1 - coverage, bar: "bg-chart-3" },
	];
	return (
		<section className="rounded-3xl border bg-card p-6 shadow-sm">
			<h2 className="font-semibold text-lg tracking-tight">Spend with an owner</h2>
			<p className="mt-2 font-semibold text-3xl tabular-nums tracking-tight">{percent(coverage)}</p>
			<ul className="mt-4 space-y-3 text-sm">
				{rows.map((r) => (
					<li key={r.label}>
						<div className="flex items-baseline justify-between gap-3">
							<span className="text-muted-foreground">{r.label}</span>
							<span className="tabular-nums">{usd(r.amount)}/mo</span>
						</div>
						<div aria-hidden="true" className="mt-1 h-2 rounded-full bg-muted">
							<div className={`h-full rounded-full ${r.bar}`} style={{ width: `${r.share * 100}%` }} />
						</div>
					</li>
				))}
			</ul>
			{p.unowned.length > 0 && (
				<Link to="/unowned" className="mt-4 inline-block font-medium text-brand text-sm hover:underline">
					{p.unowned.length} {p.unowned.length === 1 ? "prefix" : "prefixes"} to claim
				</Link>
			)}
		</section>
	);
}
