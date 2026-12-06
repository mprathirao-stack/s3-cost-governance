import { Link } from "@tanstack/react-router";
import { AppMark } from "#/components/app/app-mark";
import { useDemo } from "#/components/app/demo";
import { ViewAsMenu } from "#/components/app/view-as-menu";
import { ThemeToggle } from "#/components/theme-toggle";

const tab =
	"relative py-3 text-white/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-waterline rounded-sm [&.active]:font-medium [&.active]:text-foreground [&.active]:after:absolute [&.active]:after:inset-x-0 [&.active]:after:bottom-0 [&.active]:after:h-[3px] [&.active]:after:rounded-t-sm [&.active]:after:bg-waterline";

export function SiteHeader() {
	const { approvals, viewAs, portfolio } = useDemo();
	const unowned = portfolio.unowned.length;
	const pending = approvals.filter((a) => a.status === "pending").length;

	return (
		// The navy band is the sky in the iceberg mark; the active tab's underline is its cyan waterline.
		// The "dark" class gives everything inside dark-mode colours, so it reads on navy in both themes.
		<header id="top" className="dark bg-header text-foreground">
			<div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-6 pt-3">
				<Link to="/" className="flex items-center gap-2.5 font-semibold text-[15px]">
					<AppMark className="size-7" />
					S3 Cost Governance
				</Link>
				<div className="ml-auto flex items-center gap-2">
					<ViewAsMenu />
					<ThemeToggle />
				</div>
				<nav aria-label="Main" className="-mb-px flex w-full gap-6 overflow-x-auto overflow-y-hidden text-sm">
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
							<span className="ml-1.5 rounded-md bg-white/12 px-1.5 py-0.5 font-medium font-mono text-[11px] text-foreground tabular-nums">
								{pending}
								<span className="sr-only"> pending</span>
							</span>
						)}
					</Link>
					<Link to="/unowned" className={tab}>
						Unowned
						{unowned > 0 && (
							<span className="ml-1.5 rounded-md bg-chart-3/30 px-1.5 py-0.5 font-medium font-mono text-[11px] text-foreground tabular-nums">
								{unowned}
								<span className="sr-only"> without an owner</span>
							</span>
						)}
					</Link>
					<Link to="/policy" className={tab}>
						Policy
					</Link>
					<Link to="/import" className={tab}>
						Import
					</Link>
				</nav>
			</div>
		</header>
	);
}
