import { teamColor, teamIcon, teamKey } from "#/lib/teams";
import { cn } from "#/lib/utils";

const SIZE = {
	xs: "size-4 rounded-[4px] text-[8px]",
	sm: "size-6 rounded-md text-[10px]",
	lg: "size-9 rounded-lg text-[13px]",
};

/**
 * A team's icon (in the style of the app's iceberg mark), or its key on its colour if it has no
 * icon. Decoration: the team's name is always written next to it.
 */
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
	const icon = teamIcon(managerId);
	if (icon) {
		return <img src={icon} alt="" aria-hidden="true" className={cn("shrink-0", SIZE[size], className)} />;
	}
	return (
		<span
			aria-hidden="true"
			style={{ backgroundColor: teamColor(managerId) }}
			className={cn(
				"inline-grid shrink-0 place-items-center font-medium font-mono text-white leading-none",
				SIZE[size],
				className,
			)}
		>
			{teamKey(team)}
		</span>
	);
}
