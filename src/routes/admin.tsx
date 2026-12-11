import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { AgencyLogo } from "#/components/site";
import { ButtonLink } from "#/components/wayfare";
import { pageTitle } from "#/data/agency";
import { adminSession } from "#/server/admin";

// The agency's panel. Cloudflare Access signs people in before they get here; adminSession checks
// its token again (src/server/admin.ts).
export const Route = createFileRoute("/admin")({
	loader: () => adminSession(),
	head: () => ({
		meta: [
			{ title: pageTitle("Panel") },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: AdminLayout,
	errorComponent: ({ error }) => (
		<main id="main" className="container-page py-24">
			<h1 className="font-display text-h1">Panel</h1>
			<p className="mt-4 text-muted-foreground">{(error as Error).message}</p>
		</main>
	),
});

function AdminLayout() {
	const session = Route.useLoaderData();
	return (
		<div className="min-h-dvh bg-background">
			<header className="border-b">
				<div className="container-page flex h-header items-center gap-2 sm:gap-4">
					<Link
						to="/admin"
						className="inline-flex items-center gap-3 rounded-sm no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
					>
						<AgencyLogo size={22} />
						<span className="type-label text-muted-foreground max-sm:hidden">
							Panel
						</span>
					</Link>
					<nav aria-label="Panel" className="flex gap-0.5 sm:gap-1">
						{(
							[
								["/admin", "Salidas"],
								["/admin/reservas", "Reservas"],
								["/admin/tours", "Tours"],
							] as const
						).map(([to, label]) => (
							<Link
								key={to}
								to={to}
								activeOptions={{ exact: to === "/admin" }}
								className="inline-flex h-control-sm items-center rounded-pill px-2.5 sm:px-4 font-medium text-foreground no-underline hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[status=active]:bg-foreground data-[status=active]:text-background"
							>
								{label}
							</Link>
						))}
					</nav>
					<span className="ml-auto truncate text-small text-muted-foreground max-sm:hidden">
						{session.email}
					</span>
					<ButtonLink
						href="/"
						variant="outline"
						size="sm"
						className="max-sm:hidden"
					>
						Ver el sitio
					</ButtonLink>
				</div>
			</header>
			<main id="main" className="container-page pt-8 pb-24">
				<Outlet />
			</main>
		</div>
	);
}
