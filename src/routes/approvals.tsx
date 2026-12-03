import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useId } from "react";
import { z } from "zod";
import { useDemo } from "#/components/app/demo";
import { PageHeader } from "#/components/app/page-header";
import { Panel } from "#/components/app/panel";
import { PersonChip } from "#/components/app/person-chip";
import { ToneBadge } from "#/components/app/tone-badge";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { usd } from "#/lib/format";
import { ApprovalStatus, ApprovalType } from "#/lib/model";
import { filterApprovals, ownerOf, pendingSavings } from "#/lib/rules";
import { approvalLabel, approvalTypeLabel } from "#/lib/tones";

/** Filters live in the address, so a filtered queue can be bookmarked or shared. */
const Search = z.object({
	status: ApprovalStatus.optional().catch(undefined),
	type: ApprovalType.optional().catch(undefined),
	q: z.string().max(100).optional().catch(undefined),
});

export const Route = createFileRoute("/approvals")({
	head: () => ({ meta: [{ title: "Approvals · S3 Cost Governance" }] }),
	validateSearch: Search,
	component: Approvals,
});

const ALL = "all";

function Approvals() {
	const search = Route.useSearch();
	const navigate = useNavigate({ from: Route.fullPath });
	const { portfolio: p, approvals, decide } = useDemo();
	const searchId = useId();
	const statusId = useId();
	const typeId = useId();

	const rows = filterApprovals(p, approvals, search);
	const pending = approvals.filter((a) => a.status === "pending");
	const setSearch = (next: Partial<z.infer<typeof Search>>) =>
		void navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });

	return (
		<>
			<PageHeader
				eyebrow="Approvals"
				title="Cleanup requests"
				lead={`${pending.length} waiting for a decision, worth an estimated ${usd(pendingSavings(p, approvals))} a month.`}
			/>

			<div className="flex flex-wrap items-end gap-4">
				<div className="space-y-1.5">
					<Label htmlFor={statusId}>Status</Label>
					<Select
						value={search.status ?? ALL}
						onValueChange={(v) => setSearch({ status: v === ALL ? undefined : ApprovalStatus.parse(v) })}
					>
						<SelectTrigger id={statusId} className="w-40">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL}>All statuses</SelectItem>
							<SelectItem value="pending">Pending</SelectItem>
							<SelectItem value="approved">Approved</SelectItem>
							<SelectItem value="rejected">Rejected</SelectItem>
						</SelectContent>
					</Select>
				</div>
				<div className="space-y-1.5">
					<Label htmlFor={typeId}>Type</Label>
					<Select
						value={search.type ?? ALL}
						onValueChange={(v) => setSearch({ type: v === ALL ? undefined : ApprovalType.parse(v) })}
					>
						<SelectTrigger id={typeId} className="w-48">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL}>All types</SelectItem>
							<SelectItem value="retention_change">Retention change</SelectItem>
							<SelectItem value="deletion">Partition deletion</SelectItem>
						</SelectContent>
					</Select>
				</div>
				<div className="min-w-56 flex-1 space-y-1.5 sm:max-w-xs">
					<Label htmlFor={searchId}>Search</Label>
					<Input
						id={searchId}
						type="search"
						placeholder="Dataset or owner"
						value={search.q ?? ""}
						onChange={(e) => setSearch({ q: e.target.value || undefined })}
					/>
				</div>
			</div>

			<Panel title="Requests" description={`${rows.length} shown`} flush>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className="pl-6">Dataset</TableHead>
							<TableHead>Owner</TableHead>
							<TableHead>Change</TableHead>
							<TableHead className="text-right">Saves</TableHead>
							<TableHead>Raised</TableHead>
							<TableHead>Status</TableHead>
							<TableHead className="pr-6">
								<span className="sr-only">Decision</span>
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{rows.map((r) => {
							const { dataset, employee } = ownerOf(p, r.datasetId);
							return (
								<TableRow key={r.id}>
									<TableCell className="pl-6">
										<Link
											to="/datasets/$datasetId"
											params={{ datasetId: dataset.id }}
											className="font-medium hover:text-brand hover:underline"
										>
											{dataset.name}
										</Link>
										<div className="text-muted-foreground text-xs">{approvalTypeLabel(r.type)}</div>
									</TableCell>
									<TableCell>
										<PersonChip name={employee.name} />
									</TableCell>
									<TableCell className="max-w-64 whitespace-normal">{r.proposedChange}</TableCell>
									<TableCell className="text-right tabular-nums">{usd(r.estimatedSavings)}/mo</TableCell>
									<TableCell className="text-muted-foreground tabular-nums">{r.createdAt}</TableCell>
									<TableCell>
										<ToneBadge {...approvalLabel(r.status)} />
									</TableCell>
									<TableCell className="pr-6 text-right">
										{r.status === "pending" ? (
											<div className="flex justify-end gap-2">
												<Button size="sm" className="rounded-full" onClick={() => decide(r.id, "approved")}>
													Approve<span className="sr-only"> {dataset.name}</span>
												</Button>
												<Button
													size="sm"
													variant="outline"
													className="rounded-full"
													onClick={() => decide(r.id, "rejected")}
												>
													Reject<span className="sr-only"> {dataset.name}</span>
												</Button>
											</div>
										) : (
											<span className="text-muted-foreground text-xs">Decided</span>
										)}
									</TableCell>
								</TableRow>
							);
						})}
						{rows.length === 0 && (
							<TableRow>
								<TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
									No requests match these filters.
								</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>
			</Panel>
		</>
	);
}
