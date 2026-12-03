import { Link } from "@tanstack/react-router";
import { ThemeToggle } from "#/components/theme-toggle";
export function SiteHeader() {
	return (
		<header id="top" className="border-b">
			<div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
				<Link to="/" className="font-semibold">
					S3 Cost Governance
				</Link>
				<nav className="flex gap-4 text-muted-foreground text-sm">
					<Link to="/" className="[&.active]:text-foreground">
						Home
					</Link>
				</nav>
				<div className="ml-auto flex items-center gap-2">
					<ThemeToggle />
				</div>
			</div>
		</header>
	);
}
