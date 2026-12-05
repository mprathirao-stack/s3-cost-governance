import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { Button } from "#/components/ui/button";
import { focusMainHeading } from "#/lib/focus";
import { tourStops } from "#/lib/rules";
import { useDemo } from "./demo";
import { PersonChip } from "./person-chip";
import { TeamMark } from "./team-mark";

/**
 * A first-visit guide on the overview: what the app is for and three things to try. Closing it
 * lasts for this browser tab, like every other demo change.
 */
export function DemoTour() {
	const { portfolio, tourOpen, closeTour } = useDemo();
	if (!tourOpen) return null;
	const { overBudgetTeam, overdueReview } = tourStops(portfolio);

	const link = "font-medium text-brand hover:underline";
	return (
		<section
			aria-labelledby="tour-title"
			className="relative rounded-xl border border-brand/25 bg-brand/[0.04] p-5"
		>
			<Button
				variant="ghost"
				size="icon"
				className="absolute top-3 right-3 rounded-full"
				onClick={() => {
					closeTour();
					focusMainHeading();
				}}
				aria-label="Close the guide"
			>
				<X aria-hidden="true" />
			</Button>
			<h2 id="tour-title" className="pr-10 font-semibold text-[15px]">
				New here? Three things to try
			</h2>
			<p className="mt-1 max-w-3xl text-muted-foreground text-sm">
				A proof of concept on synthetic data: a storage cost review for a made-up company, where every dollar
				of S3 spend is traced from a dataset to its owner, their manager and the org, and checked against
				budget.
			</p>
			<ol className="mt-4 grid gap-3 text-sm md:grid-cols-3">
				<li className="rounded-lg bg-card p-4">
					<span className="font-semibold">1. Follow the money.</span>{" "}
					{overBudgetTeam ? (
						<>
							Open{" "}
							<Link
								to="/teams/$managerId"
								params={{ managerId: overBudgetTeam.id }}
								className={`${link} inline-flex items-center gap-1.5 align-middle`}
							>
								<TeamMark managerId={overBudgetTeam.id} team={overBudgetTeam.team} size="xs" />
								{overBudgetTeam.team}
							</Link>
							, the team furthest over budget, and see whose datasets cause it.
						</>
					) : (
						"Every team is within budget right now. Open any team in the table below."
					)}
				</li>
				<li className="rounded-lg bg-card p-4">
					<span className="font-semibold">2. See a review escalate.</span>{" "}
					{overdueReview ? (
						<>
							<Link to="/people/$employeeId" params={{ employeeId: overdueReview.id }} className={link}>
								<PersonChip name={overdueReview.name} size="xs" />
							</Link>{" "}
							missed the monthly storage review, so it goes up the reporting chain.
						</>
					) : (
						"Everyone has done their monthly storage review."
					)}
				</li>
				<li className="rounded-lg bg-card p-4">
					<span className="font-semibold">3. Make a decision.</span> Approve or reject a cleanup in{" "}
					<Link to="/approvals" search={{ status: "pending" }} className={link}>
						the approvals queue
					</Link>{" "}
					and watch the totals update. "Reset the demo" undoes everything.
				</li>
			</ol>
		</section>
	);
}
