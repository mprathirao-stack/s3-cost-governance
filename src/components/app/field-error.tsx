import { cn } from "#/lib/utils";

/** The message under a field, announced to screen readers when it appears. */
export function FieldError({ id, message, className }: { id: string; message?: string; className?: string }) {
	if (!message) return null;
	return (
		<p id={id} role="alert" className={cn("text-destructive text-xs", className)}>
			{message}
		</p>
	);
}
