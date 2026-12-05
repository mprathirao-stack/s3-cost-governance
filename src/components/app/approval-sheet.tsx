import { Link } from "@tanstack/react-router";
import { Check, Clock, Minus, X } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "#/components/ui/button";
import { Label } from "#/components/ui/label";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import { Textarea } from "#/components/ui/textarea";
import { usd } from "#/lib/format";
import type { Approval } from "#/lib/model";
import {
	type ApprovalStep,
	approvalSteps,
	approvalTimeline,
	currentStep,
	ownerOf,
	seniorReason,
} from "#/lib/rules";
import { approvalLabel, approvalTypeLabel } from "#/lib/tones";
import { cn } from "#/lib/utils";
import { useDemo } from "./demo";
import { PersonChip } from "./person-chip";
import { ToneBadge } from "./tone-badge";

/**
 * One request, opened from the queue: what it changes, who has to sign and in what order, the
 * dated history, and the decision itself. A rejection needs a reason, because the owner and the
 * audit trail both need one.
 */
export function ApprovalSheet({ request, onClose }: { request: Approval | undefined; onClose: () => void }) {
	return (
		<Sheet open={request !== undefined} onOpenChange={(open) => !open && onClose()}>
			<SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
				{/* Keyed so the comment box starts empty for each request */}
				{request && <SheetBody key={request.id} request={request} />}
			</SheetContent>
		</Sheet>
	);
}

function SheetBody({ request: r }: { request: Approval }) {
	const { portfolio: p, decide } = useDemo();
	const { dataset, employee } = ownerOf(p, r.datasetId);
	const steps = approvalSteps(p, r);
	const step = currentStep(p, r);
	const why = r.status === "pending" ? seniorReason(p, r) : null;
	const [comment, setComment] = useState("");
	const [error, setError] = useState<string | null>(null);
	const commentId = useId();

	const act = (decision: "approved" | "rejected") => {
		try {
			decide(r.id, decision, comment);
			setComment("");
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "That decision couldn't be saved.");
		}
	};

	return (
		<>
			<SheetHeader className="border-b p-6">
				<div className="flex items-center gap-2">
					<ToneBadge {...approvalLabel(r.status)} />
					<span className="text-muted-foreground text-xs">
						{approvalTypeLabel(r.type)} · {r.id}
					</span>
				</div>
				<SheetTitle className="text-xl tracking-tight">{r.proposedChange}</SheetTitle>
				<SheetDescription>
					<Link
						to="/datasets/$datasetId"
						params={{ datasetId: dataset.id }}
						className="font-medium text-brand hover:underline"
					>
						{dataset.name}
					</Link>{" "}
					· estimated saving{" "}
					<span className="font-semibold text-foreground">{usd(r.estimatedSavings)}/mo</span>
				</SheetDescription>
			</SheetHeader>

			<section aria-labelledby={`${commentId}-chain`} className="space-y-3 border-b p-6">
				<h3 id={`${commentId}-chain`} className="font-semibold text-[13px]">
					Approval chain
				</h3>
				<ol className="space-y-2">
					<li className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-3">
						<PersonChip name={employee.name} detail="Requested" />
						<StepIcon state="approved" />
					</li>
					{steps.map((s) => (
						<li
							key={s.role}
							className={cn(
								"flex items-center justify-between gap-3 rounded-lg border px-4 py-3",
								s.state === "waiting" && "border-brand/40 bg-brand/5",
							)}
						>
							<PersonChip name={s.name} detail={stepDetail(s)} />
							<StepIcon state={s.state} />
						</li>
					))}
				</ol>
				{why && <p className="text-muted-foreground text-xs">{why} The policy sets this.</p>}
			</section>

			<section aria-labelledby={`${commentId}-history`} className="space-y-3 border-b p-6">
				<h3 id={`${commentId}-history`} className="font-semibold text-[13px]">
					Activity
				</h3>
				<ol className="relative space-y-4 border-l pl-5">
					{approvalTimeline(p, r).map((e) => (
						<li key={`${e.on}-${e.who}-${e.what}`} className="text-sm">
							<span
								aria-hidden="true"
								className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full bg-border"
							/>
							<p>
								<span className="font-medium">
									<PersonChip name={e.who} size="xs" />
								</span>{" "}
								{e.what.toLowerCase()}
								<span className="text-muted-foreground"> · {e.on}</span>
							</p>
							{e.note && <p className="mt-0.5 text-muted-foreground">“{e.note}”</p>}
						</li>
					))}
				</ol>
			</section>

			{step ? (
				<SheetFooter className="gap-3 p-6">
					<div className="space-y-1.5">
						<Label htmlFor={commentId}>
							Comment {step && <span className="text-muted-foreground">(needed to reject)</span>}
						</Label>
						<Textarea
							id={commentId}
							value={comment}
							onChange={(e) => {
								setComment(e.target.value);
								setError(null);
							}}
							placeholder="What you checked, or why not"
							aria-invalid={error ? true : undefined}
							aria-describedby={error ? `${commentId}-error` : undefined}
						/>
					</div>
					{error && (
						<p id={`${commentId}-error`} role="alert" className="text-destructive text-sm">
							{error}
						</p>
					)}
					<div className="flex flex-wrap justify-end gap-2">
						<Button variant="outline" onClick={() => act("rejected")}>
							Reject
						</Button>
						<Button onClick={() => act("approved")}>
							Approve as {step.name} ({step.role})
						</Button>
					</div>
				</SheetFooter>
			) : (
				<p role="status" className="p-6 text-muted-foreground text-sm">
					This request is {r.status}. Its decisions are part of the audit trail and can't be changed.
				</p>
			)}
		</>
	);
}

const stepDetail = (s: ApprovalStep) =>
	s.state === "waiting"
		? `${s.role} · awaiting decision`
		: s.state === "upcoming"
			? `${s.role} · after the step above`
			: `${s.role} · ${s.state} ${s.decision?.on ?? ""}`.trim();

function StepIcon({ state }: { state: ApprovalStep["state"] }) {
	const map = {
		approved: { Icon: Check, label: "Signed", cls: "bg-brand text-brand-foreground" },
		rejected: { Icon: X, label: "Rejected", cls: "bg-destructive text-white" },
		waiting: { Icon: Clock, label: "Waiting", cls: "bg-chart-3/20 text-foreground" },
		upcoming: { Icon: Minus, label: "Not yet", cls: "bg-muted text-muted-foreground" },
		skipped: { Icon: Minus, label: "Skipped", cls: "bg-muted text-muted-foreground" },
	} as const;
	const { Icon, label, cls } = map[state];
	return (
		<span className="flex shrink-0 items-center gap-2 text-muted-foreground text-xs">
			{label}
			<span aria-hidden="true" className={cn("grid size-6 place-items-center rounded-full", cls)}>
				<Icon className="size-3.5" />
			</span>
		</span>
	);
}
