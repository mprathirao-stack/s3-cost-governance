import { Link } from "@tanstack/react-router";
import { usd } from "#/lib/format";
import type { Portfolio } from "#/lib/model";
import { tieringOpportunities } from "#/lib/rules";

/** The cheapest cleanup there is: cold data moved to a cheaper storage class, nothing deleted. */
export function TieringCard({ portfolio: p }: { portfolio: Portfolio }) {
	const all = tieringOpportunities(p);
	const total = all.reduce((t, x) => t + x.plan.savings, 0);
	return (
		<section className="rounded-3xl border bg-card p-6 shadow-sm">
			<h2 className="font-semibold text-lg tracking-tight">Cheaper storage classes</h2>
			<p className="mt-2 font-semibold text-3xl text-brand tabular-nums tracking-tight">{usd(total)}/mo</p>
			<p className="mt-1 text-muted-foreground text-sm">
				Estimated, across {all.length} datasets of cold data. Nothing gets deleted.
			</p>
			<ul className="mt-4 divide-y text-sm">
				{all.slice(0, 3).map(({ d, plan }) => (
					<li key={d.id} className="flex items-baseline justify-between gap-3 py-2 first:pt-0">
						<Link
							to="/datasets/$datasetId"
							params={{ datasetId: d.id }}
							className="truncate font-medium hover:text-brand hover:underline"
						>
							{d.name}
						</Link>
						<span className="shrink-0 tabular-nums">{usd(plan.savings)}/mo</span>
					</li>
				))}
			</ul>
		</section>
	);
}
