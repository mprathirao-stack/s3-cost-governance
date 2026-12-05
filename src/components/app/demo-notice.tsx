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

/**
 * Says plainly, on every page, that this is a proof of concept on made-up data and not connected
 * to anything real, and lets people undo their changes.
 */
export function DemoNotice() {
	const { portfolio, changed, reset } = useDemo();
	return (
		<aside aria-label="About this demo" className="border-chart-3/40 border-b bg-chart-3/12">
			<div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-6 py-2 text-muted-foreground text-xs">
				<span className="rounded-md border border-chart-3/60 bg-background px-1.5 py-0.5 font-semibold text-[11px] text-foreground uppercase tracking-wide">
					Proof of concept
				</span>
				<span className="text-foreground">
					<span className="font-medium">Synthetic data:</span> a fictional company, made-up people and
					numbers, as of {asOfLabel(portfolio.asOf)}. Not connected to AWS.
				</span>
				<span className="hidden items-center gap-1.5 md:inline-flex">
					·{/* AWS's own architecture icon, unaltered, beside the plain-text name it stands for. */}
					<img src="/brands/amazon-s3.svg" alt="" width={24} height={24} className="rounded-[3px]" />
					Modelled on Amazon S3 storage pricing
				</span>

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
