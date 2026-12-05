import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ClaimForm } from "#/components/app/claim-form";
import { useDemo } from "#/components/app/demo";
import { PageHeader } from "#/components/app/page-header";
import { Panel } from "#/components/app/panel";
import { PersonChip } from "#/components/app/person-chip";
import { ToneBadge } from "#/components/app/tone-badge";
import { daysAgo, percent, tb, usd } from "#/lib/format";
import { getEmployee, getManager, ownershipCoverage, tieringPlan, unownedSpend } from "#/lib/rules";

export const Route = createFileRoute("/unowned")({
	head: () => ({ meta: [{ title: "Unowned storage · S3 Cost Governance" }] }),
	component: Unowned,
});

/**
 * Storage nobody has claimed. It's on the bill, but with no owner it can't be budgeted, reviewed
 * or cleaned up, so the first job is to find whose it is.
 */
function Unowned() {
	const { portfolio: p } = useDemo();
	const [claimed, setClaimed] = useState<{ prefixId: string; name: string; employeeId: string }[]>([]);
	const spend = unownedSpend(p);

	return (
		<>
			<PageHeader
				eyebrow="Unowned storage"
				title={p.unowned.length > 0 ? `${usd(spend)} a month has no owner` : "Every dollar has an owner"}
				lead={
					p.unowned.length > 0
						? `${percent(1 - ownershipCoverage(p))} of S3 spend. Until someone claims it, nobody budgets it, reviews it or cleans it up.`
						: "Everything on the bill belongs to a person and a team."
				}
			/>

			{claimed.length > 0 && (
				<div role="status" className="rounded-xl border border-brand/30 bg-brand/5 p-5 text-sm">
					<ul className="space-y-1">
						{claimed.map((c) => (
							<li key={c.prefixId}>
								<span className="font-medium">{c.name}</span> now belongs to{" "}
								<PersonChip name={getEmployee(p, c.employeeId).name} size="xs" />.{" "}
								<Link
									to="/datasets/$datasetId"
									params={{ datasetId: c.prefixId }}
									className="font-medium text-brand hover:underline"
								>
									Open {c.name}
								</Link>
							</li>
						))}
					</ul>
				</div>
			)}

			<div className="grid gap-5">
				{p.unowned.map((u) => {
					const plan = tieringPlan(p, u);
					const team = u.likelyManagerId ? getManager(p, u.likelyManagerId).team : undefined;
					return (
						<Panel
							key={u.id}
							title={u.name}
							description={
								<code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs">{u.s3Path}</code>
							}
							action={<span className="font-semibold text-lg tabular-nums">{usd(u.spend)}/mo</span>}
						>
							<div className="grid gap-5 md:grid-cols-2">
								<div className="space-y-3 text-sm">
									<p>
										<span className="font-medium">Clue: </span>
										{u.hint}
									</p>
									<p className="text-muted-foreground">
										{u.type} · {u.environment} · {tb(u.sizeTb)} · last read{" "}
										{daysAgo(u.lastAccessedDays).toLowerCase()}
									</p>
									<div className="flex flex-wrap gap-2">
										{team ? (
											<ToneBadge tone="neutral" label={`Points to ${team}`} />
										) : (
											<ToneBadge tone="warning" label="No clue to the owner" />
										)}
										{plan && (
											<ToneBadge
												tone="good"
												label={`Could save ${usd(plan.savings)}/mo in a cheaper class`}
											/>
										)}
									</div>
								</div>
								<ClaimForm
									prefix={u}
									onClaimed={(employeeId) =>
										setClaimed((c) => [...c, { prefixId: u.id, name: u.name, employeeId }])
									}
								/>
							</div>
						</Panel>
					);
				})}
			</div>
		</>
	);
}
