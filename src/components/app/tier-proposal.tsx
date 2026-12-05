import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { TierSwatch } from "#/components/app/tier-swatch";
import { Button } from "#/components/ui/button";
import { tb, usd } from "#/lib/format";
import type { Dataset } from "#/lib/model";
import { STORAGE_PRICE_PER_GB, tieringPlan } from "#/lib/rules";
import { useDemo } from "./demo";

/**
 * The owner's storage-class form: what could move to a cheaper class, what it saves, and one
 * button to send it for approval. Moving data is reversible, unlike deleting it, so it's the
 * cleanup to try first.
 */
export function TierProposal({ dataset }: { dataset: Dataset }) {
	const { portfolio: p, proposeTier } = useDemo();
	const [error, setError] = useState<string | null>(null);
	const [sent, setSent] = useState(false);
	const plan = tieringPlan(p, dataset);

	return (
		<div className="space-y-4 text-sm">
			<p>
				Now in <span className="font-medium">{dataset.storageClass}</span> (
				{priceText(STORAGE_PRICE_PER_GB[dataset.storageClass])} per GB-month).
			</p>
			{plan ? (
				<>
					<ul className="divide-y rounded-lg border">
						{plan.moves.map((m) => (
							<li key={m.to} className="flex items-center justify-between gap-4 px-4 py-3">
								<span className="inline-flex items-start gap-2.5">
									<TierSwatch tier={m.to} className="mt-1.5" />
									<span>
										<span className="font-medium">{tb(m.sizeTb)}</span> to {m.to}
										<span className="block text-muted-foreground text-xs">
											{priceText(STORAGE_PRICE_PER_GB[m.to])} per GB-month
										</span>
									</span>
								</span>
								<span className="font-semibold text-brand tabular-nums">{usd(m.savings)}/mo</span>
							</li>
						))}
					</ul>
					<p className="text-muted-foreground">{plan.because}</p>
					<Button
						onClick={() => {
							try {
								proposeTier(dataset.id);
								setError(null);
								setSent(true);
							} catch (err) {
								setSent(false);
								setError(err instanceof Error ? err.message : "That request couldn't be sent.");
							}
						}}
					>
						Request this move
					</Button>
				</>
			) : (
				<p className="text-muted-foreground">
					{dataset.storageClass === "Glacier Instant Retrieval" ? (
						"Already in the cheapest class this app plans with."
					) : (
						<>
							Nothing to move: the data is read too recently for a cheaper class under the{" "}
							<Link to="/policy" className="font-medium text-brand hover:underline">
								current policy
							</Link>
							.
						</>
					)}
				</p>
			)}
			{error && (
				<p role="alert" className="text-destructive">
					{error}
				</p>
			)}
			{sent && (
				<p role="status">
					Sent. It's waiting in the{" "}
					<Link
						to="/approvals"
						search={{ status: "pending" }}
						className="font-medium text-brand hover:underline"
					>
						approvals queue
					</Link>
					.
				</p>
			)}
		</div>
	);
}

const priceText = (n: number) => `$${n.toFixed(4).replace(/0+$/, "")}`;
