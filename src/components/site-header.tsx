import { Link } from "@tanstack/react-router";
import { useDemo } from "#/components/app/demo";
import { ViewAsMenu } from "#/components/app/view-as-menu";
import { ThemeToggle } from "#/components/theme-toggle";

const tab =
	"relative py-3 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-sm [&.active]:font-medium [&.active]:text-foreground [&.active]:after:absolute [&.active]:after:inset-x-0 [&.active]:after:-bottom-px [&.active]:after:h-0.5 [&.active]:after:bg-brand";

export function SiteHeader() {
	const { approvals, viewAs, portfolio } = useDemo();
	const unowned = portfolio.unowned.length;
	const pending = approvals.filter((a) => a.status === "pending").length;

	return (
		<header id="top" className="border-b bg-background">
			<div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-6 pt-3">
				<Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
					<span
						aria-hidden="true"
						className="grid size-7 place-items-center rounded-lg bg-brand text-brand-foreground"
					>
						<svg
							aria-hidden="true"
							viewBox="0 0 24 24"
							className="size-4"
							fill="none"
							stroke="currentColor"
							strokeWidth={2}
							strokeLinecap="round"
						>
							<ellipse cx="12" cy="6" rx="7" ry="2.5" />
							<path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" />
						</svg>
					</span>
					S3 Cost Governance
				</Link>
				<div className="ml-auto flex items-center gap-2">
					<ViewAsMenu />
					<ThemeToggle />
				</div>
				<nav aria-label="Main" className="-mb-px flex w-full gap-6 overflow-x-auto text-sm">
					<Link to="/" activeOptions={{ exact: true }} className={tab}>
						Overview
					</Link>
					<Link to="/teams/$managerId" params={{ managerId: viewAs }} className={tab}>
						My team
					</Link>
					<Link to="/budgets" className={tab}>
						Budgets
					</Link>
					<Link to="/approvals" className={tab}>
						Approvals
						{pending > 0 && (
							<span className="ml-1.5 rounded-full bg-brand/10 px-1.5 py-0.5 font-semibold text-[11px] text-brand tabular-nums">
								{pending}
								<span className="sr-only"> pending</span>
							</span>
						)}
					</Link>
					<Link to="/unowned" className={tab}>
						Unowned
						{unowned > 0 && (
							<span className="ml-1.5 rounded-full bg-chart-3/20 px-1.5 py-0.5 font-semibold text-[11px] text-foreground tabular-nums">
								{unowned}
								<span className="sr-only"> without an owner</span>
							</span>
						)}
					</Link>
					<Link to="/policy" className={tab}>
						Policy
					</Link>
				</nav>
			</div>
		</header>
	);
}
