import { teamColor, teamKey } from "#/lib/teams";
import { cn } from "#/lib/utils";

/** A team's key on its colour. Decoration: the team's name is always written next to it. */
export function TeamMark({
	managerId,
	team,
	size = "sm",
	className,
}: {
	managerId: string;
	team: string;
	size?: "xs" | "sm" | "lg";
	className?: string;
}) {
	return (
		<span
			aria-hidden="true"
			style={{ backgroundColor: teamColor(managerId) }}
			className={cn(
				"inline-grid shrink-0 place-items-center font-mono font-medium text-white leading-none",
				size === "xs" && "size-4 rounded-[4px] text-[8px]",
				size === "sm" && "size-6 rounded-md text-[10px]",
				size === "lg" && "size-9 rounded-lg text-[13px]",
				className,
			)}
		>
			{teamKey(team)}
		</span>
	);
}
