/**
 * TanStack Form keeps a field's errors as a list: zod issues (objects with a message) when a schema
 * checked it, or plain strings. This turns the first one into words to show.
 */
export function errorText(errors: readonly unknown[]): string | undefined {
	for (const e of errors) {
		if (typeof e === "string" && e) return e;
		if (typeof e === "object" && e !== null && "message" in e && typeof e.message === "string")
			return e.message;
	}
	return undefined;
}
