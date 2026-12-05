import { TeamMark } from "#/components/app/team-mark";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { photoFor } from "#/lib/people";
import { initials } from "#/lib/tones";
import { cn } from "#/lib/utils";

/**
 * A person's headshot and name; the name is the label, the photo is decoration. Initials show
 * while the photo loads or if there isn't one. Pass `team` to show the team's mark beside it.
 */
export function PersonChip({
	name,
	detail,
	team,
	size = "sm",
}: {
	name: string;
	detail?: string;
	/** The team this person leads or belongs to; shown as a mark before `detail`. */
	team?: { managerId: string; name: string };
	/** xs: a small inline face beside a name in a sentence or a list. */
	size?: "xs" | "sm" | "lg";
}) {
	const photo = photoFor(name);
	return (
		<span
			className={cn("inline-flex min-w-0 items-center align-middle", size === "xs" ? "gap-1.5" : "gap-2.5")}
		>
			<Avatar
				aria-hidden="true"
				className={cn(size === "lg" ? "size-11" : size === "xs" ? "size-5" : "size-7")}
			>
				{photo && <AvatarImage src={photo} alt="" />}
				<AvatarFallback
					className={cn(
						"bg-muted font-semibold text-foreground",
						size === "lg" ? "text-sm" : size === "xs" ? "text-[9px]" : "text-[11px]",
					)}
				>
					{initials(name)}
				</AvatarFallback>
			</Avatar>
			<span className="min-w-0">
				<span className={cn("block truncate", size !== "xs" && "font-medium")}>{name}</span>
				{(detail || team) && (
					<span className="flex items-center gap-1.5 truncate text-muted-foreground text-xs">
						{team && <TeamMark managerId={team.managerId} team={team.name} size="xs" />}
						{detail ?? team?.name}
					</span>
				)}
			</span>
		</span>
	);
}
