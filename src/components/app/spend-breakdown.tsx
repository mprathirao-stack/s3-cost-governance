import { useState } from "react";
import { TeamMark } from "#/components/app/team-mark";
import { TierSwatch } from "#/components/app/tier-swatch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { percent, signedUsd, usd } from "#/lib/format";
import { type Portfolio, StorageClass } from "#/lib/model";
import { GROUPINGS, type Grouping, spendBy } from "#/lib/rules";
import { cn } from "#/lib/utils";

const isTier = (v: string): v is StorageClass => StorageClass.options.some((c) => c === v);
const isGrouping = (v: string): v is Grouping => GROUPINGS.some((g) => g === v);

/** This month's spend grouped one of four ways, each with its share and the change since last month. */
export function SpendBreakdown({ portfolio: p }: { portfolio: Portfolio }) {
	const [by, setBy] = useState<Grouping>("team");
	const rows = spendBy(p, by);
	const total = rows.reduce((t, r) => t + r.spend, 0);
	const biggest = Math.max(1, ...rows.map((r) => r.spend));
	const teamOf = (group: string) => (by === "team" ? p.managers.find((m) => m.team === group) : undefined);

	return (
		<Tabs value={by} onValueChange={(v) => isGrouping(v) && setBy(v)} className="gap-4">
			<TabsList aria-label="Group spend by">
				{GROUPINGS.map((g) => (
					<TabsTrigger key={g} value={g} className="text-foreground/80 data-[state=active]:text-foreground">
						{g[0]?.toUpperCase()}
						{g.slice(1)}
					</TabsTrigger>
				))}
			</TabsList>
			<TabsContent value={by}>
				<table className="w-full text-sm">
					<caption className="sr-only">S3 spend by {by}, this month and the change since last month</caption>
					<thead className="text-left text-muted-foreground text-xs">
						<tr>
							<th scope="col" className="pb-2 font-medium capitalize">
								{by}
							</th>
							<th scope="col" className="hidden pb-2 font-medium sm:table-cell">
								<span className="sr-only">Share</span>
							</th>
							<th scope="col" className="pb-2 text-right font-medium">
								This month
							</th>
							<th scope="col" className="pb-2 text-right font-medium">
								vs last month
							</th>
						</tr>
					</thead>
					<tbody className="divide-y">
						{rows.map((r) => {
							const change = r.spend - r.lastMonth;
							return (
								<tr key={r.group}>
									<th scope="row" className="py-2.5 pr-3 text-left font-medium">
										<span className="inline-flex items-center gap-2">
											{teamOf(r.group) && (
												<TeamMark managerId={teamOf(r.group)?.id ?? ""} team={r.group} size="sm" />
											)}
											{by === "storage class" && isTier(r.group) && <TierSwatch tier={r.group} />}
											{r.group}
										</span>
									</th>
									<td className="hidden w-1/3 py-2.5 pr-4 sm:table-cell">
										<div className="flex items-center gap-2">
											<div aria-hidden="true" className="h-2 flex-1 rounded-full bg-muted">
												<div
													className={cn(
														"h-full rounded-full",
														r.group === "No owner" ? "bg-chart-3" : "bg-foreground/70",
													)}
													style={{ width: `${(r.spend / biggest) * 100}%` }}
												/>
											</div>
											<span className="w-9 text-right text-muted-foreground text-xs tabular-nums">
												{percent(r.spend / total)}
											</span>
										</div>
									</td>
									<td className="py-2.5 text-right tabular-nums">{usd(r.spend)}</td>
									<td
										className={cn(
											"py-2.5 pl-3 text-right tabular-nums",
											change > 0 ? "text-destructive" : change < 0 ? "text-brand" : "text-muted-foreground",
										)}
									>
										{signedUsd(change)}
										{r.lastMonth > 0 && (
											<span className="ml-1 text-muted-foreground text-xs">
												({change >= 0 ? "+" : ""}
												{percent(change / r.lastMonth)})
											</span>
										)}
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</TabsContent>
		</Tabs>
	);
}
