import { escalationChain } from "#/lib/rules";
import { useDemo } from "./demo";

/** The chain a missed review climbs, as a numbered list; `active` highlights it as escalating now. */
export function EscalationPath({ managerId, active }: { managerId: string; active?: boolean }) {
	const { portfolio } = useDemo();
	return (
		<ol className="space-y-3">
			{escalationChain(portfolio, managerId).map((step, i) => (
				<li key={step.role} className="flex items-center gap-3 text-sm">
					<span
						aria-hidden="true"
						className={
							active
								? "grid size-6 shrink-0 place-items-center rounded-full bg-destructive/10 font-semibold text-destructive text-xs"
								: "grid size-6 shrink-0 place-items-center rounded-full bg-muted font-semibold text-muted-foreground text-xs"
						}
					>
						{i + 1}
					</span>
					<span>
						<span className="text-muted-foreground">{step.role}: </span>
						<span className="font-medium">{step.name}</span>
					</span>
				</li>
			))}
		</ol>
	);
}
