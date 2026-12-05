import {
	createRootRoute,
	type ErrorComponentProps,
	HeadContent,
	Outlet,
	ScriptOnce,
	Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { DemoProvider, useDemo } from "#/components/app/demo";
import { DemoNotice } from "#/components/app/demo-notice";
import { NotFound } from "#/components/site/not-found";
import { SiteFooter } from "#/components/site-footer";
import { SiteHeader } from "#/components/site-header";
import { SITE_DESCRIPTION, SITE_IMAGE_ALT, SITE_NAME, SITE_URL } from "#/lib/site";
import { themeScript } from "#/lib/theme";
import { getPortfolio } from "#/server/portfolio";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: SITE_NAME },
			{ name: "description", content: SITE_DESCRIPTION },
			{ name: "theme-color", content: "#007e46" },
			{ property: "og:type", content: "website" },
			{ property: "og:site_name", content: SITE_NAME },
			{ property: "og:title", content: SITE_NAME },
			{ property: "og:description", content: SITE_DESCRIPTION },
			{ property: "og:url", content: SITE_URL },
			{ property: "og:image", content: `${SITE_URL}/social-preview.png` },
			{ property: "og:image:width", content: "1280" },
			{ property: "og:image:height", content: "640" },
			{ property: "og:image:alt", content: SITE_IMAGE_ALT },
			{ name: "twitter:card", content: "summary_large_image" },
		],
		links: [
			{ rel: "stylesheet", href: appCss },
			{ rel: "icon", href: "/favicon.ico", sizes: "48x48" },
			{ rel: "icon", href: "/favicon-32.png", type: "image/png", sizes: "32x32" },
			{ rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
		],
	}),
	// The synthetic portfolio is small: load it once on the server, every page reads it from the demo store.
	loader: () => getPortfolio(),
	shellComponent: RootDocument,
	component: RootLayout,
	pendingComponent: Loading,
	errorComponent: LoadFailed,
	notFoundComponent: NotFound,
});

function RootDocument({ children }: { children: ReactNode }) {
	return (
		// suppressHydrationWarning: the theme script may add the `dark` class before React loads
		<html lang="en" suppressHydrationWarning>
			<head>
				{/* Sets light/dark before the page paints; rendered on the server only, then removes itself */}
				<ScriptOnce>{themeScript}</ScriptOnce>
				<HeadContent />
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	);
}

function RootLayout() {
	const portfolio = Route.useLoaderData();
	return (
		<DemoProvider initial={portfolio}>
			<div className="min-h-screen">
				<SiteHeader />
				<DemoNotice />
				<Page />
			</div>
			<SiteFooter />
		</DemoProvider>
	);
}

/** The page itself, remounted on "Reset the demo" so inputs show the reset values, not stale typing. */
function Page() {
	const { generation } = useDemo();
	return (
		<main key={generation} className="mx-auto max-w-6xl space-y-8 px-6 py-10 md:py-12">
			<Outlet />
		</main>
	);
}

function Loading() {
	return (
		<p role="status" className="px-6 py-24 text-center text-muted-foreground">
			Loading the cost data…
		</p>
	);
}

function LoadFailed({ error }: ErrorComponentProps) {
	console.error(error);
	return (
		<div role="alert" className="mx-auto max-w-md px-6 py-24 text-center">
			<h1 className="font-medium text-3xl tracking-tight">The cost data didn't load</h1>
			<p className="mt-3 text-muted-foreground">Refresh the page to try again.</p>
		</div>
	);
}
