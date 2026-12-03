import { z } from "zod";

/** What the greeting server function accepts. zod checks it on the server before it's used. */
export const GreetingInput = z.object({ name: z.string().trim().min(1).max(50) });

export function greet(name: string): string {
	const cleaned = name.trim();
	if (!cleaned) throw new Error("name must not be empty");
	return `Hello, ${cleaned}!`;
}
