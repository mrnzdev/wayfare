import {
	createRootRoute,
	HeadContent,
	Outlet,
	Scripts,
} from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { AppLink } from "#/components/site";
import { Toaster } from "#/components/ui/sonner";
import { TooltipProvider } from "#/components/ui/tooltip";
import { LinkProvider } from "#/components/wayfare";
import { AGENCY, pageTitle } from "#/data/agency";
import { agencyJsonLd } from "#/lib/agent-files";
import { brandCss, fontsHref } from "#/lib/brand";
import { THEME_COLOR, THEME_SCRIPT } from "#/lib/theme";
import NotFoundPage from "#/pages/NotFoundPage";
import { getCatalog } from "#/server/catalog";
import appCss from "../styles/app.css?url";

const isNotFound = (m?: { routeId: string; loaderData?: unknown }) =>
	m?.routeId === "__root__" || (m?.routeId === "/tours/$slug" && !m.loaderData);

const BRAND_CSS = brandCss(AGENCY.theme);

/** The address this copy of the site is served from (production, staging or local). */
const siteOrigin = createIsomorphicFn()
	.server(() => new URL(getRequest().url).origin)
	.client(() => location.origin);

// The design system's display and body fonts, used unless the agency brings its own. The mono font
// (labels, codes) is always the design system's.
const FONTS =
	"https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Instrument+Sans:wght@400..700&display=swap";
const FONT_MONO =
	"https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap";

export const Route = createRootRoute({
	head: ({ matches }) => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			// 404s say so in the tab: an address no route matches (only this one did), or a tour
			// that doesn't exist (its loader throws notFound, so it has no data and its head never runs).
			{
				title: isNotFound(matches.at(-1))
					? pageTitle("Página no encontrada")
					: `${AGENCY.name} · ${AGENCY.tagline}`,
			},
			{
				name: "description",
				content: AGENCY.home.lead,
			},
			// Staging builds (pnpm deploy:staging) keep test copies of the site out of search engines.
			...(import.meta.env.VITE_STAGING
				? [{ name: "robots", content: "noindex, nofollow" }]
				: []),
			{ property: "og:type", content: "website" },
			{ property: "og:site_name", content: AGENCY.name },
			{
				property: "og:url",
				content: `${siteOrigin()}${matches.at(-1)?.pathname ?? "/"}`,
			},
			{
				property: "og:image",
				content: `${siteOrigin()}/photos/${AGENCY.home.heroPhoto}/0.jpg`,
			},
			// Who runs the site, for search engines and agents.
			{ "script:ld+json": agencyJsonLd(AGENCY, siteOrigin()) },
			// Browser UI color (phones). One tag: the theme script sets it to the active theme.
			{ name: "theme-color", content: THEME_COLOR.light },
		],
		links: [
			// The page itself, without filters or booking parameters in the query.
			{
				rel: "canonical",
				href: `${siteOrigin()}${matches.at(-1)?.pathname ?? "/"}`,
			},
			{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
			{ rel: "preconnect", href: "https://fonts.googleapis.com" },
			{
				rel: "preconnect",
				href: "https://fonts.gstatic.com",
				crossOrigin: "anonymous",
			},
			{ rel: "stylesheet", href: fontsHref(AGENCY.theme, FONTS) },
			{ rel: "stylesheet", href: FONT_MONO },
			{ rel: "stylesheet", href: appCss },
		],
	}),
	// The agency's catalog: every page lists, searches or links tours. Fresh for a minute, so
	// navigating doesn't refetch it each time.
	loader: () => getCatalog(),
	staleTime: 60_000,
	shellComponent: RootDocument,
	component: Outlet,
	notFoundComponent: NotFoundPage,
});

function RootDocument({ children }: { children: React.ReactNode }) {
	return (
		// The theme script sets data-theme on <html> before React hydrates, so that attribute may differ.
		<html lang="es-UY" suppressHydrationWarning>
			<head>
				<HeadContent />
				{/* The agency's colors and fonts over the design system's (empty without a theme). */}
				{BRAND_CSS ? (
					// biome-ignore lint/security/noDangerouslySetInnerHtml: built by brandCss from validated colors and font names
					<style dangerouslySetInnerHTML={{ __html: BRAND_CSS }} />
				) : null}
				{/* Saved theme, applied while the head is parsed: before the first paint, so no flash. */}
				{/* biome-ignore lint/security/noDangerouslySetInnerHtml: static, trusted inline script */}
				<script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
			</head>
			<body>
				<LinkProvider value={AppLink}>
					<TooltipProvider>{children}</TooltipProvider>
				</LinkProvider>
				<Toaster position="bottom-center" />
				<Scripts />
			</body>
		</html>
	);
}
