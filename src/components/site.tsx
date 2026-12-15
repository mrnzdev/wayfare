import { getRouteApi, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AGENCY } from "#/data/agency";
import { PHOTOS } from "#/data/photos";
import type { Catalog, Tour } from "#/lib/catalog";
import { inWhen, nextDeparture, type When } from "#/lib/search";
import { cn } from "#/lib/utils";
import { Badge } from "./ui/badge";
import {
	Footer,
	Header,
	hasRoom,
	type LinkProps,
	Logo,
	TourCard,
	type TourCardProps,
} from "./wayfare";

// Internal paths navigate client-side through the router; everything else is a normal link.
export function AppLink({ href, ...rest }: LinkProps) {
	if (!href.startsWith("/")) return <a href={href} {...rest} />;
	const [beforeHash, hash] = href.split("#");
	const [pathname, query] = beforeHash.split("?");
	// Numbers stay numbers, or the router quotes them in the URL (?personas=%224%22).
	const search = query
		? Object.fromEntries(
				[...new URLSearchParams(query)].map(([k, v]) => [
					k,
					/^\d+$/.test(v) ? Number(v) : v,
				]),
			)
		: undefined;
	// Paths are built from data, so they are not statically known routes.
	// "Current page" is decided by the design system (aria-current), so the router only
	// marks a link active when the whole address matches — never /#grupos while on /.
	return (
		<Link
			to={pathname as "/"}
			search={search as never}
			hash={hash}
			activeOptions={{ exact: true, includeHash: true, includeSearch: true }}
			{...rest}
		/>
	);
}

const root = getRouteApi("__root__");
/** The agency's catalog (tours with upcoming departures), loaded once by the root route. */
export const useCatalog = (): Catalog => root.useLoaderData();

export function badge(b?: Tour["badge"]) {
	if (b === "new") return <Badge variant="citron">Nueva ruta</Badge>;
	if (b === "guaranteed")
		return (
			<Badge variant="lagoon">
				<span data-slot="badge-dot" />
				Salida garantizada
			</Badge>
		);
	if (b === "few") return <Badge variant="brand">Últimos lugares</Badge>;
	return null;
}

// A tour's card. `search` is the month and group size being searched: the card then shows the first
// departure with room in that month and the group total. Elsewhere it shows the next departure.
export function TourCardFor({
	tour: t,
	search,
	...rest
}: {
	tour: Tour;
	search?: When & { who: number };
} & Partial<TourCardProps>) {
	const ctx = search || { who: 1 };
	const departure = nextDeparture(t, ctx);
	const open = t.departures.filter(
		(d) => d.status !== "soldout" && inWhen(d, ctx),
	);
	const moreDates = Math.max(
		0,
		open.length - (departure?.status === "soldout" ? 0 : 1),
	);
	// From a search, the tour page opens with the card's date and group already chosen.
	const q = search
		? `?personas=${search.who}${departure && hasRoom(departure, search.who) ? `&salida=${departure.id}` : ""}`
		: "";
	return (
		<TourCard
			href={`/tours/${t.id}${q}`}
			title={t.title}
			place={t.place}
			days={t.days}
			groupSize={t.groupSize}
			pace={t.pace}
			price={t.price}
			// No stars until someone has rated it.
			rating={t.reviews > 0 ? t.rating : undefined}
			reviews={t.reviews}
			tone={t.tone}
			soldOut={t.soldOut}
			// Scarcity and "guaranteed" live on the departure line (next to their date), not on the photo.
			tag={t.badge === "new" ? badge("new") : null}
			departure={departure}
			moreDates={moreDates}
			people={search?.who}
			image={PHOTOS[t.id]?.[0].thumb}
			{...rest}
		/>
	);
}

export type Section = "salidas" | "viajes" | "";

/** The agency's logo: its image (a light one on the dark footer) or its name as a wordmark. */
export function AgencyLogo(p: { size: number; inverse?: boolean }) {
	const { logo, name } = AGENCY;
	return (
		<Logo
			size={p.size}
			inverse={p.inverse}
			src={(p.inverse && logo.srcOnDark) || logo.src}
			name={logo.src ? name : logo.text || name}
		/>
	);
}

export function SiteHeader({ current }: { current: Section }) {
	return (
		<Header
			agencyName={AGENCY.name}
			logo={<AgencyLogo size={24} />}
			account={{
				label: "Mis viajes",
				href: "/mis-viajes",
				current: current === "viajes",
			}}
			links={[
				// The logo already goes home: "Destinos" jumps to the destinations on it.
				{ label: "Destinos", href: "/#destinos" },
				{ label: "Salidas", href: "/salidas", current: current === "salidas" },
				{ label: "Grupos y empresas", href: "/#grupos" },
			]}
		/>
	);
}

export function SiteFooter() {
	return (
		<Footer
			agencyName={AGENCY.name}
			logo={<AgencyLogo size={26} inverse />}
			description={AGENCY.description}
			columns={[
				{
					title: "Destinos",
					links: AGENCY.footerDestinations,
				},
				{
					title: "Agencia",
					links: [
						{ label: "Salidas", href: "/salidas" },
						{ label: "Grupos y empresas", href: "/#grupos" },
						{ label: "Mis viajes", href: "/mis-viajes" },
						{ label: "Sobre nosotros", href: "/nosotros" },
						{ label: "Contacto", href: "/contacto" },
						{ label: "Privacidad", href: "/privacidad" },
						{ label: "Créditos de fotos", href: "/creditos" },
					],
				},
			]}
			contact={AGENCY.contact}
			payments={AGENCY.payments}
			social={AGENCY.social}
			registry={AGENCY.registry}
		/>
	);
}

export function Page({
	current,
	children,
	mainClass,
}: {
	current: Section;
	children: ReactNode;
	mainClass?: string;
}) {
	return (
		<>
			<SiteHeader current={current} />
			<main id="main" className={cn("pb-24", mainClass)}>
				{children}
			</main>
			<SiteFooter />
		</>
	);
}
