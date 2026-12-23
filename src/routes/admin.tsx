import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import {
	CalendarDays,
	ExternalLink,
	Map as MapIcon,
	Ticket,
} from "lucide-react";
import { AgencyLogo } from "#/components/site";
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

const NAV = [
	{ to: "/admin", label: "Salidas", icon: CalendarDays },
	{ to: "/admin/reservas", label: "Reservas", icon: Ticket },
	{ to: "/admin/tours", label: "Tours", icon: MapIcon },
] as const;

const focus =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** A sidebar on desktop; on phones and tablets, a slim top bar and tabs at the bottom, by the thumb. */
function AdminLayout() {
	const { email, unpaid } = Route.useLoaderData();
	return (
		// --admin-nav: the height the bottom tabs take, for anything else that sticks to the bottom.
		<div className="min-h-dvh bg-background [--admin-nav:calc(4rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:[--admin-nav:0px]">
			<header className="flex h-14 items-center justify-between gap-4 border-b px-(--gutter-page) lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:gap-8 lg:border-r lg:border-b-0 lg:px-4 lg:py-6">
				<Link
					to="/admin"
					className={`inline-flex items-center gap-3 rounded-sm no-underline lg:px-3 ${focus}`}
				>
					<AgencyLogo size={22} />
					<span className="type-label text-muted-foreground">Panel</span>
				</Link>
				<nav
					aria-label="Panel"
					className="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:grid max-lg:h-(--admin-nav) max-lg:grid-cols-3 max-lg:border-t max-lg:bg-card max-lg:pb-[env(safe-area-inset-bottom)] lg:flex lg:flex-col lg:gap-1"
				>
					{NAV.map(({ to, label, icon: Icon }) => {
						const count = to === "/admin/reservas" ? unpaid : 0;
						return (
							<Link
								key={to}
								to={to}
								activeOptions={{ exact: to === "/admin", includeSearch: false }}
								className="group relative flex touch-manipulation items-center font-medium text-muted-foreground no-underline transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[status=active]:font-semibold data-[status=active]:text-foreground max-lg:flex-col max-lg:justify-center max-lg:gap-1 max-lg:text-label lg:h-control-sm lg:gap-3 lg:rounded-md lg:px-3 lg:hover:bg-muted/60 lg:data-[status=active]:bg-muted"
							>
								<Icon
									className="size-5 group-data-[status=active]:text-brand-text"
									aria-hidden
								/>
								{label}
								{count ? (
									<span className="grid h-5 min-w-5 place-items-center rounded-pill bg-brand px-1.5 text-label font-semibold text-on-brand tabular-nums max-lg:absolute max-lg:top-1.5 max-lg:left-[calc(50%+0.5rem)] lg:ml-auto">
										{count}
										<span className="sr-only"> sin pagar</span>
									</span>
								) : null}
							</Link>
						);
					})}
				</nav>
				<div className="flex min-w-0 items-center lg:mt-auto lg:flex-col lg:items-stretch lg:gap-3">
					<a
						href="/"
						target="_blank"
						rel="noopener noreferrer"
						className={`inline-flex h-control-sm items-center gap-2 rounded-md text-small font-medium text-foreground no-underline lg:px-3 lg:hover:bg-muted/60 ${focus}`}
					>
						Ver el sitio
						<ExternalLink className="size-4" aria-hidden />
					</a>
					<span
						title={email}
						className="truncate px-3 text-small text-muted-foreground max-lg:hidden"
					>
						{email}
					</span>
				</div>
			</header>
			<main
				id="main"
				className="mx-auto w-full max-w-[72rem] min-w-0 px-(--gutter-page) pt-6 pb-[calc(var(--admin-nav)+3rem)] lg:px-10 lg:pt-10"
			>
				<Outlet />
			</main>
		</div>
	);
}
