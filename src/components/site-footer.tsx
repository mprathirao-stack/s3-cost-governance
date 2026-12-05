import { SOURCE_URL } from "#/lib/site";

/** The fine print on every page: what this is, that it's all made up, and the trademark note. */
export function SiteFooter() {
	return (
		<footer className="border-t bg-card">
			<div className="mx-auto max-w-6xl space-y-2 px-6 py-8 text-muted-foreground text-xs leading-relaxed">
				<p>
					<span className="font-semibold text-foreground">
						S3 Cost Governance is a portfolio proof of concept.
					</span>{" "}
					Everything in it is synthetic: the company (Halden), its people and their AI-generated photos, the
					teams, datasets and every dollar. It isn't connected to AWS or to any real account, and changes you
					make stay in your browser tab.
				</p>
				<p>
					Amazon S3 and AWS are trademarks of Amazon.com, Inc. or its affiliates; this project isn't
					affiliated with or endorsed by AWS.{" "}
					<a href={SOURCE_URL} className="font-medium text-brand hover:underline">
						Source code on GitHub
					</a>
					.
				</p>
			</div>
		</footer>
	);
}
