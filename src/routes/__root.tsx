import {
	createRootRoute,
	HeadContent,
	Outlet,
	Scripts,
} from "@tanstack/react-router";
import { AppLink } from "#/components/site";
import { Toaster } from "#/components/ui/sonner";
import { TooltipProvider } from "#/components/ui/tooltip";
import { LinkProvider } from "#/components/wayfare";
import { THEME_COLOR, THEME_SCRIPT } from "#/lib/theme";
import NotFoundPage from "#/pages/NotFoundPage";
import appCss from "../styles/app.css?url";

const isNotFound = (m?: { routeId: string; loaderData?: unknown }) =>
	m?.routeId === "__root__" || (m?.routeId === "/tours/$slug" && !m.loaderData);

const FONTS =
	"https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400..700&display=swap";

export const Route = createRootRoute({
	head: ({ matches }) => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			// 404s say so in the tab: an address no route matches (only this one did), or a tour
			// that doesn't exist (its loader throws notFound, so it has no data and its head never runs).
			{
				title: isNotFound(matches.at(-1))
					? "Página no encontrada · Wayfare"
					: "Wayfare · Tours en grupos chicos por Uruguay",
			},
			{
				name: "description",
				content:
					"Escapadas de uno a cinco días por Colonia, Rocha, las bodegas y el norte. Grupos de hasta 14 personas y reserva sin pagar por adelantado.",
			},
			// Browser UI color (phones). One tag: the theme script sets it to the active theme.
			{ name: "theme-color", content: THEME_COLOR.light },
		],
		links: [
			{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
			{ rel: "preconnect", href: "https://fonts.googleapis.com" },
			{
				rel: "preconnect",
				href: "https://fonts.gstatic.com",
				crossOrigin: "anonymous",
			},
			{ rel: "stylesheet", href: FONTS },
			{ rel: "stylesheet", href: appCss },
		],
	}),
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
