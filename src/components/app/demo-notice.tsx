import { Button } from "#/components/ui/button";
import { focusMainHeading } from "#/lib/focus";
import { useDemo } from "./demo";

const asOfLabel = (iso: string) =>
	new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
		year: "numeric",
		timeZone: "UTC",
	});

/** Says plainly that this is a demo on made-up data, and lets people undo their changes. */
export function DemoNotice() {
	const { portfolio, changed, reset } = useDemo();
	return (
		<aside aria-label="About this demo" className="border-b bg-muted/40">
			<div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-6 py-2 text-muted-foreground text-xs">
				<span className="font-semibold text-foreground">Demo</span>
				<span>Synthetic data for a fictional company · as of {asOfLabel(portfolio.asOf)}</span>
				<span className="hidden sm:inline">· changes stay in this browser tab</span>
				{changed && (
					<Button
						variant="link"
						size="sm"
						className="ml-auto h-auto p-0 text-xs"
						onClick={() => {
							reset();
							focusMainHeading();
						}}
					>
						Reset the demo
					</Button>
				)}
			</div>
		</aside>
	);
}
