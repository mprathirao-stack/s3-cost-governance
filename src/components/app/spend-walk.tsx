import { Link } from "@tanstack/react-router";
import { signedUsd, usd } from "#/lib/format";
import type { Portfolio } from "#/lib/model";
import { spendChange } from "#/lib/rules";
import { cn } from "#/lib/utils";

/**
 * Last month's bill to this month's in four steps that add up to the dollar, then the datasets
 * that moved most, each with the reason. Increases are red, decreases green, and every amount
 * carries its sign too, so colour is never the only cue.
 */
export function SpendWalk({ portfolio: p }: { portfolio: Portfolio }) {
	const c = spendChange(p);
	const biggest = Math.max(1, ...c.steps.map((s) => Math.abs(s.amount)));

	return (
		<div className="grid gap-6 md:grid-cols-2">
			<div>
				<h3 className="mb-3 font-semibold text-[13px]">From last month to this month</h3>
				<ul className="space-y-2.5 text-sm">
					<Row label="Last month" amount={usd(c.lastMonth)} strong />
					{c.steps.map((s) => (
						<li key={s.label}>
							<div className="flex items-baseline justify-between gap-3">
								<span className="text-muted-foreground">{s.label}</span>
								<span
									className={cn(
										"font-medium tabular-nums",
										s.amount > 0 ? "text-destructive" : s.amount < 0 ? "text-brand" : "",
									)}
								>
									{signedUsd(s.amount)}
								</span>
							</div>
							<div aria-hidden="true" className="mt-1 h-1.5 rounded-full bg-muted">
								<div
									className={cn("h-full rounded-full", s.amount >= 0 ? "bg-destructive/70" : "bg-brand")}
									style={{ width: `${(Math.abs(s.amount) / biggest) * 100}%` }}
								/>
							</div>
						</li>
					))}
					<Row label="This month" amount={usd(c.thisMonth)} strong />
				</ul>
			</div>
			<div>
				<h3 className="mb-3 font-semibold text-[13px]">Biggest movers</h3>
				<ul className="divide-y text-sm">
					{c.movers.slice(0, 5).map((m) => (
						<li key={m.id} className="py-2.5 first:pt-0">
							<div className="flex items-baseline justify-between gap-3">
								{m.kind === "dataset" ? (
									<Link
										to="/datasets/$datasetId"
										params={{ datasetId: m.id }}
										className="truncate font-medium hover:text-brand hover:underline"
									>
										{m.name}
									</Link>
								) : (
									<Link to="/unowned" className="truncate font-medium hover:text-brand hover:underline">
										{m.name}
									</Link>
								)}
								<span
									className={cn(
										"shrink-0 font-medium tabular-nums",
										m.change > 0 ? "text-destructive" : "text-brand",
									)}
								>
									{signedUsd(m.change)}
								</span>
							</div>
							<p className="mt-0.5 truncate text-muted-foreground text-xs">{m.reason}</p>
						</li>
					))}
				</ul>
			</div>
		</div>
	);
}

function Row({ label, amount, strong }: { label: string; amount: string; strong?: boolean }) {
	return (
		<li className={cn("flex items-baseline justify-between gap-3", strong && "border-y py-2 font-semibold")}>
			<span>{label}</span>
			<span className="tabular-nums">{amount}</span>
		</li>
	);
}
