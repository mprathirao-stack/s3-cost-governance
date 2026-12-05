import type { StorageClass } from "#/lib/model";
import { TIER_COLOR } from "#/lib/tones";
import { cn } from "#/lib/utils";

/** A storage class's colour. Decoration: the class's name is always written next to it. */
export function TierSwatch({ tier, className }: { tier: StorageClass; className?: string }) {
	return (
		<span
			aria-hidden="true"
			style={{ backgroundColor: TIER_COLOR[tier] }}
			className={cn("inline-block size-2.5 shrink-0 rounded-[3px]", className)}
		/>
	);
}
