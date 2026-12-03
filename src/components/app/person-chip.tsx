import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { initials } from "#/lib/tones";
import { cn } from "#/lib/utils";

/** A person's initials and name; the name is the label, the avatar is decoration. */
export function PersonChip({
	name,
	detail,
	size = "sm",
}: {
	name: string;
	detail?: string;
	size?: "sm" | "lg";
}) {
	return (
		<span className="inline-flex min-w-0 items-center gap-2.5">
			<Avatar aria-hidden="true" className={cn(size === "lg" ? "size-11" : "size-7")}>
				<AvatarFallback
					className={cn("bg-muted font-semibold text-foreground", size === "lg" ? "text-sm" : "text-[11px]")}
				>
					{initials(name)}
				</AvatarFallback>
			</Avatar>
			<span className="min-w-0">
				<span className="block truncate font-medium">{name}</span>
				{detail && <span className="block truncate text-muted-foreground text-xs">{detail}</span>}
			</span>
		</span>
	);
}
