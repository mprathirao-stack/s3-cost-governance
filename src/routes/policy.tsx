import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { useId, useState } from "react";
import { useDemo } from "#/components/app/demo";
import { PageHeader } from "#/components/app/page-header";
import { Panel } from "#/components/app/panel";
import { PolicyRule } from "#/components/app/policy-rule";
import { Button } from "#/components/ui/button";
import { Label } from "#/components/ui/label";
import { Switch } from "#/components/ui/switch";
import { usd } from "#/lib/format";
import {
	datasetInsight,
	isForecastStale,
	isOverForecast,
	isReviewOverdue,
	isSpike,
	seniorReason,
	tieringOpportunities,
} from "#/lib/rules";

export const Route = createFileRoute("/policy")({
	head: () => ({ meta: [{ title: "Policy · S3 Cost Governance" }] }),
	component: PolicyPage,
});

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function PolicyPage() {
	const { portfolio: p, approvals, setPolicy, resetPolicy } = useDemo();
	const [round, setRound] = useState(0);
	const switchId = useId();
	const policy = p.policy;

	// What each line does to the data right now, so a change shows its effect before anyone commits to it.
	const count = (test: (d: (typeof p.datasets)[number]) => boolean) => p.datasets.filter(test).length;
	const newAndHigh = count((d) => datasetInsight(p, d).label === "New + high spend");
	const overdue = p.employees.filter((e) => isReviewOverdue(p, e)).length;
	const spikes = p.datasets.filter((d) => isSpike(p, d)).length;
	const tiering = tieringOpportunities(p);
	const tieringSavings = tiering.reduce((t, x) => t + x.plan.savings, 0);
	const pending = approvals.filter((a) => a.status === "pending");
	const twoStep = pending.filter((a) => seniorReason(p, a)).length;

	return (
		<>
			<PageHeader
				eyebrow="Policy"
				title="The rules behind every flag"
				lead="These are business decisions, so they're written as sentences, not buried in code. Change a number and every page updates at once."
				aside={
					<Button
						variant="outline"
						size="sm"
						className="rounded-full"
						onClick={() => {
							resetPolicy();
							setRound((r) => r + 1);
						}}
					>
						<RotateCcw aria-hidden="true" />
						Restore defaults
					</Button>
				}
			/>

			{/* Keyed so the inputs show the defaults again after "Restore defaults" */}
			<div key={round} className="grid gap-5">
				<Panel title="Reviews and flags" description="What counts as needing attention.">
					<div className="divide-y">
						<PolicyRule
							label="Review due every (days)"
							before="Everyone reviews their storage every"
							value={policy.reviewDueDays}
							unit="days"
							after="days."
							onChange={(v) => setPolicy({ reviewDueDays: v })}
							effect={`${plural(overdue, "person", "people")} overdue now`}
						/>
						<PolicyRule
							label="High spend from (USD a month)"
							before="Spend of"
							value={policy.highSpendUsd}
							unit="usd"
							after="a month or more is high."
							onChange={(v) => setPolicy({ highSpendUsd: v })}
							effect={`${plural(newAndHigh, "dataset")} new and high spend`}
						/>
						<PolicyRule
							label="New for (days)"
							before="A dataset counts as new for"
							value={policy.newDatasetMaxAgeDays}
							unit="days"
							after="days."
							onChange={(v) => setPolicy({ newDatasetMaxAgeDays: v })}
							effect="New datasets can't be forecast yet"
						/>
						<PolicyRule
							label="Spike growth (percent)"
							before="A month-over-month jump of"
							value={policy.spikeGrowth}
							unit="percent"
							after="or more…"
							onChange={(v) => setPolicy({ spikeGrowth: v })}
							effect={`${plural(spikes, "spike")} this month`}
						/>
						<PolicyRule
							label="Spike floor (USD)"
							before="…and at least"
							value={policy.spikeMinUsd}
							unit="usd"
							after="is a spike."
							onChange={(v) => setPolicy({ spikeMinUsd: v })}
							effect="Keeps small datasets from crying wolf"
						/>
						<PolicyRule
							label="Over forecast by (percent)"
							before="Spend more than"
							value={policy.overForecastTolerance}
							unit="percent"
							after="over forecast needs a re-forecast."
							onChange={(v) => setPolicy({ overForecastTolerance: v })}
							effect={`${plural(
								count((d) => isOverForecast(p, d)),
								"dataset",
							)} over forecast`}
						/>
						<PolicyRule
							label="Stale forecast gap (percent)"
							before="Forecast and actual more than"
							value={policy.staleForecastVariance}
							unit="percent"
							after="apart need a second look."
							onChange={(v) => setPolicy({ staleForecastVariance: v })}
							effect={`${plural(
								count((d) => isForecastStale(p, d)),
								"forecast",
							)} to check`}
						/>
					</div>
				</Panel>

				<Panel
					title="Storage classes"
					description="When cold data can move somewhere cheaper. Moving is reversible; deleting isn't."
				>
					<div className="divide-y">
						<PolicyRule
							label="Infrequent Access after (days)"
							before="Data nobody has read for"
							value={policy.infrequentAfterDays}
							unit="days"
							after="days can move to Infrequent Access."
							onChange={(v) => {
								if (v >= policy.glacierAfterDays)
									throw new Error(`Keep it below the Glacier line (${policy.glacierAfterDays} days).`);
								setPolicy({ infrequentAfterDays: v });
							}}
							effect={`${usd(tieringSavings)}/mo across ${plural(tiering.length, "dataset")}`}
						/>
						<PolicyRule
							label="Glacier after (days)"
							before="Data nobody has read for"
							value={policy.glacierAfterDays}
							unit="days"
							after="days can move to Glacier Instant Retrieval."
							onChange={(v) => {
								if (v <= policy.infrequentAfterDays)
									throw new Error(
										`Keep it above the Infrequent Access line (${policy.infrequentAfterDays} days).`,
									);
								setPolicy({ glacierAfterDays: v });
							}}
							effect="Estimated from S3 list prices"
						/>
					</div>
				</Panel>

				<Panel
					title="Approvals"
					description="The owner's manager signs every cleanup. Some also need the senior manager."
				>
					<div className="divide-y">
						<PolicyRule
							label="Second approver from (USD a month)"
							before="Changes saving"
							value={policy.seniorApprovalUsd}
							unit="usd"
							after="a month or more also need the senior manager."
							onChange={(v) => setPolicy({ seniorApprovalUsd: v })}
							effect={`${twoStep} of ${pending.length} pending requests need two signatures`}
						/>
						<div className="flex flex-col gap-2 pt-4 md:flex-row md:items-center md:justify-between md:gap-6">
							<div className="flex items-center gap-3 text-[15px]">
								<Switch
									id={switchId}
									checked={policy.deletionsNeedSenior}
									onCheckedChange={(on) => setPolicy({ deletionsNeedSenior: on })}
								/>
								<Label htmlFor={switchId} className="font-normal text-[15px]">
									Deleting data always needs the senior manager too.
								</Label>
							</div>
							<p className="text-muted-foreground text-sm md:text-right">
								Already-decided requests keep the signatures they got
							</p>
						</div>
					</div>
				</Panel>
			</div>
		</>
	);
}
