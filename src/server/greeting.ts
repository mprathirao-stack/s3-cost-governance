import { createServerFn } from "@tanstack/react-start";
import { GreetingInput, greet } from "#/lib/greeting";

/** A server function: runs on the server (the Cloudflare Worker), callable from any route. */
export const getGreeting = createServerFn({ method: "GET" })
	.validator(GreetingInput)
	.handler(({ data }) => ({
		message: greet(data.name),
		renderedAt: new Date().toISOString(),
	}));
