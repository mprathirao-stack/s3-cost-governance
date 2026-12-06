import { createFileRoute } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { useMemo, useState } from "react";
import { useDemo } from "#/components/app/demo";
import { ImportResult, runImport } from "#/components/app/import-result";
import { PageHeader } from "#/components/app/page-header";
import { Panel } from "#/components/app/panel";
import { SampleFilePanel } from "#/components/app/sample-file-panel";
import { Button } from "#/components/ui/button";
import { getSampleExports } from "#/server/samples";

export const Route = createFileRoute("/import")({
	head: () => ({ meta: [{ title: "Import from AWS · S3 Cost Governance" }] }),
	loader: () => getSampleExports(),
	component: ImportPage,
});

/**
 * How a month would load from AWS: two mock exports in AWS's own format, made from the demo
 * company. Visitors can read and download them, then run the import and check every line is
 * charged, left out or rejected, and that the result matches the rest of the app.
 */
function ImportPage() {
	const { cur, lens } = Route.useLoaderData();
	const { portfolio: p } = useDemo();
	const [ran, setRan] = useState(false);
	const result = useMemo(
		() => (ran ? runImport(p, cur.text, lens.text) : null),
		[ran, p, cur.text, lens.text],
	);

	return (
		<>
			<PageHeader
				eyebrow="Import · mock AWS exports"
				title="Load a month from AWS's own exports"
				lead="Two mock files in AWS's format, made from the demo company: the bill (a Cost and Usage Report) and the sizes (a Storage Lens export). Open them, then run the import. Every line is charged to a dataset, left out on purpose, or rejected with a reason."
			/>

			<div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
				<SampleFilePanel
					title="Cost and Usage Report"
					description="What each prefix cost this month, with S3 split cost allocation turned on."
					sample={cur}
					columns={[
						["lineItem/UsageType", "Usage type"],
						["resourceTags/aws:s3:PrefixLevel1", "Prefix 1"],
						["resourceTags/aws:s3:PrefixLevel2", "Prefix 2"],
						["lineItem/UnblendedCost", "Cost"],
					]}
				/>
				<SampleFilePanel
					title="Storage Lens export"
					description="How big each prefix is, and in which storage class."
					sample={lens}
					columns={[
						["record_type", "Record"],
						["record_value", "Prefix"],
						["storage_class", "Class"],
						["metric_name", "Metric"],
					]}
				/>
			</div>

			<Panel title="How the import works" description="The same rules a real month would go through.">
				<div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
					<ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-sm">
						<li>
							<span className="font-medium">Who owns it comes from the catalog</span>, not from tags: the bill
							only says which prefix was charged. The longest catalogued path that holds it wins.
						</li>
						<li>
							<span className="font-medium">Storage Lens sets size and storage class</span>, which drive the
							tiering flags. It has no "last read" date, so that stays in the catalog.
						</li>
						<li>
							<span className="font-medium">No line is dropped silently.</span> Tax, credits and other
							services are left out with a reason; anything that can't be charged to someone is rejected.
						</li>
					</ul>
					<Button onClick={() => setRan(true)} disabled={ran} className="shrink-0">
						<Play aria-hidden="true" />
						{ran ? "Imported" : "Run the import"}
					</Button>
				</div>
			</Panel>

			{result && <ImportResult p={p} result={result} />}
		</>
	);
}
