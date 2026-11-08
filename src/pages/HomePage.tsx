import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import {
	Eyebrow,
	Grid,
	H2,
	H4,
	Lead,
	Rail,
	Section,
	SectionHeader,
} from "#/components/page";
import { Page, TourCardFor } from "#/components/site";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import {
	ButtonLink,
	formatDate,
	Icon,
	plural,
	ReviewCard,
	SearchBar,
	WfLink,
	WhatsAppButton,
} from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import { HERO, PHOTOS } from "#/data/photos";
import { SUGGEST, TOURS, TYPES } from "#/data/tours";
import {
	facetCount,
	nextDeparture,
	results,
	toFilters,
	toSearch,
	whenInfo,
} from "#/lib/search";

// Each tile links to a search and shows exactly how many results that search returns.
const DESTINATIONS = (
	[
		{ name: "Colonia", photo: "colonia", search: { region: "Colonia" } },
		{ name: "Punta del Este", photo: "punta", search: { q: "Punta del Este" } },
		{ name: "Rocha", photo: "polonio", search: { region: "Rocha" } },
		{ name: "Canelones", photo: "tannat", search: { region: "Canelones" } },
		{ name: "El Norte", photo: "termas", search: { region: "Norte" } },
	] as { name: string; photo: string; search: Record<string, string> }[]
).map((d) => ({
	...d,
	count: results(toFilters(d.search)).length,
	href: `/salidas?${new URLSearchParams(d.search)}`,
}));

const TRUST = [
	{ icon: "star", title: "4,9 de 5", text: "1.248 opiniones verificadas" },
	{ icon: "users", title: "Hasta 14 personas", text: "Grupos chicos, siempre" },
	{
		icon: "shield",
		title: "Reservá sin pagar",
		text: "Confirmamos en menos de 24 h",
	},
	{
		icon: "globe",
		title: "Guías locales",
		text: "En español, inglés y portugués",
	},
] as const;

// The featured departure comes from the same data as the cards and the booking panel.
const HERO_TOUR = TOURS.find((t) => t.id === "colonia") || TOURS[0];
const HERO_DEP = nextDeparture(HERO_TOUR, { who: 2 });
// "Cuándo" counts on the home page: every tour, for the default group of 2.
const WHEN = whenInfo(toFilters({}));

const STEPS = [
	{
		title: "Elegí tu salida",
		text: "Mirá fechas, lugares disponibles y el precio final por persona. Sin letra chica.",
	},
	{
		title: "Reservá sin pagar",
		text: "Te guardamos el lugar y confirmamos en menos de 24 h. Pagás en pesos, dólares o en cuotas.",
	},
	{
		title: "Viajá tranquilo",
		text: "48 h antes te escribimos por WhatsApp con el punto de encuentro y el nombre de tu guía.",
	},
];

const REVIEWS = [
	{
		quote:
			"Colonia en grupo chico fue otra cosa. Nadie corriendo y el guía conocía a todo el pueblo.",
		name: "Lucía Fernández",
		origin: "Buenos Aires",
		date: "Enero 2027",
		tour: "Colonia y Carmelo",
	},
	{
		quote:
			"Fuimos por el Carnaval y volvimos por el Cabo. La organización, impecable.",
		name: "Rafael Souza",
		origin: "Porto Alegre",
		date: "Marzo 2027",
		tour: "Cabo Polonio sin apuro",
	},
	{
		quote: "Hice la Ruta del Tannat con mis padres. Nos trataron como en casa.",
		name: "Martina Pereira",
		origin: "Montevideo",
		date: "Abril 2027",
		tour: "Ruta del Tannat",
	},
];

export default function HomePage() {
	const navigate = useNavigate();
	const [types, setTypes] = useState<string[]>([]);
	// "Próximas salidas" means soonest first: the same rules as /salidas sorted by next departure,
	// so the chip counts match what the chips show.
	const f = { ...toFilters({ orden: "date" }), types };
	const list = results(f).slice(0, 6);
	const opts = TYPES.map((o) => ({
		value: o.value,
		label: o.label,
		count: facetCount(f, "types", (t) => t.types.includes(o.value)),
	}));
	return (
		<Page current="destinos">
			<div className="container-page">
				<section
					aria-labelledby="hero-h"
					className="grid items-center gap-8 pt-8 lg:grid-cols-2 lg:gap-x-16 lg:pt-12"
				>
					<div className="flex flex-col gap-6">
						<div className="flex flex-col gap-4">
							<Eyebrow>Tours en grupos chicos · Uruguay</Eyebrow>
							{/* Line height 1.04 (not the display 0.92) leaves room between the lines for the highlight. */}
							<h1
								id="hero-h"
								className="font-display text-display-xl leading-[1.04]"
							>
								Uruguay,{" "}
								{/* The highlight hugs the letters (cap height to just below the baseline) instead of
								    the font's taller glyph box, and "sin apuro" never splits across lines. */}
								<mark className="inline-block rounded-[0.14em] pt-[0.02em] pb-[0.06em] leading-[0.78] whitespace-nowrap">
									sin apuro
								</mark>
								.
							</h1>
						</div>
						<Lead>
							Escapadas de uno a cinco días por Colonia, la costa de Rocha, las
							bodegas y el norte. Guías de acá, grupos de hasta 14 personas y
							reserva sin pagar por adelantado.
						</Lead>
					</div>
					{/* Phones: the photo goes under the search, so "Buscar" makes the first screen. */}
					<div className="relative max-lg:order-last">
						<img
							src={HERO.src}
							srcSet={`${HERO.thumb} 800w, ${HERO.src} 1600w`}
							sizes="(max-width: 1023px) 100vw, 50vw"
							alt={HERO.alt}
							fetchPriority="high"
							className="block aspect-4/3 w-full rounded-lg object-cover object-[70%_center] lg:aspect-5/4"
						/>
						<WfLink
							href="/tours/colonia"
							className="absolute right-4 bottom-4 left-4 flex flex-col gap-1 rounded-md bg-card p-4 text-foreground no-underline shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:right-auto md:bottom-6 md:left-6 md:max-w-70"
						>
							<Eyebrow>
								Próxima salida · {formatDate(HERO_DEP?.date || "")}
							</Eyebrow>
							<strong className="font-display text-h3">
								{HERO_TOUR.title}
							</strong>
							{HERO_DEP?.status === "few" ? (
								<span className="text-small font-semibold text-brand-text">
									Quedan {HERO_DEP.spotsLeft} lugares
								</span>
							) : HERO_DEP?.status === "guaranteed" ? (
								<span className="text-small font-semibold text-lagoon">
									Salida garantizada
								</span>
							) : null}
						</WfLink>
					</div>
					<SearchBar
						className="lg:col-span-2"
						suggestions={SUGGEST}
						when={WHEN}
						onSearch={(v) =>
							navigate({
								to: "/salidas",
								search: toSearch({
									...toFilters({}),
									q: v.where,
									month: v.month,
									from: v.from,
									to: v.to,
									who: Number(v.who) || 2,
								}),
							})
						}
						onSelectSuggestion={(o) =>
							o.value &&
							navigate({ to: "/tours/$slug", params: { slug: o.value } })
						}
					/>
				</section>
				<ul
					aria-label="Por qué viajar con nosotros"
					className="mt-12 grid grid-cols-1 gap-4 border-y py-6 text-small text-muted-foreground md:grid-cols-2 md:gap-6 lg:grid-cols-4"
				>
					{TRUST.map((x) => (
						<li key={x.icon} className="flex items-start gap-3">
							<Icon name={x.icon} className="size-6 shrink-0" />
							<span>
								<b className="block text-body font-semibold text-foreground">
									{x.title}
								</b>
								{x.text}
							</span>
						</li>
					))}
				</ul>

				<Section aria-labelledby="next-h">
					<div className="mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8">
						<div className="flex flex-col gap-2">
							<Eyebrow>Temporada de verano</Eyebrow>
							<H2 id="next-h">Próximas salidas</H2>
						</div>
						<ButtonLink href="/salidas" variant="outline">
							Ver todas las salidas
							<ArrowRight data-icon="inline-end" />
						</ButtonLink>
					</div>
					<ToggleGroup
						variant="chip"
						multiple
						aria-label="Filtrar por tipo de experiencia"
						value={types}
						onValueChange={setTypes}
						className="-m-1 mb-5 w-auto max-w-none overflow-x-auto p-1 [scrollbar-width:none]"
					>
						{opts.map((o) => (
							<ToggleGroupItem
								key={o.value}
								value={o.value}
								// Like the search sidebar: no results, no chip (unless it is on, so it can be removed).
								disabled={!o.count && !types.includes(o.value)}
								className="group/chip"
							>
								{types.includes(o.value) ? <Check strokeWidth={2.4} /> : null}
								{o.label}
								<span className="type-label text-muted-foreground group-data-pressed/chip:text-inherit">
									{o.count}
								</span>
							</ToggleGroupItem>
						))}
					</ToggleGroup>
					<p className="sr-only" aria-live="polite">
						{plural(list.length, "tour", "tours")}
					</p>
					<Grid>
						{list.map((t) => (
							<TourCardFor key={t.id} tour={t} />
						))}
					</Grid>
				</Section>

				<Section id="destinos" aria-labelledby="dest-h">
					<SectionHeader id="dest-h" title="Destinos" />
					<div className="-mx-(--gutter-page) flex snap-x snap-mandatory scroll-px-(--gutter-page) gap-4 overflow-x-auto px-(--gutter-page) [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-6 lg:overflow-visible lg:px-0">
						{DESTINATIONS.map((d) => (
							<WfLink
								key={d.name}
								href={d.href}
								// Photo fills the tile; a scrim (after:) keeps the white text legible in both themes.
								className="relative isolate flex aspect-3/4 shrink-0 basis-50 snap-start flex-col justify-between overflow-hidden rounded-lg bg-[#16130f] p-6 text-white no-underline transition-transform duration-200 ease-wf after:absolute after:inset-0 after:-z-1 after:bg-[linear-gradient(to_top,rgb(0_0_0/0.7),rgb(0_0_0/0.1)_55%,rgb(0_0_0/0.45))] hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:basis-auto"
							>
								<img
									src={PHOTOS[d.photo][0].thumb}
									alt=""
									loading="lazy"
									className="absolute inset-0 -z-1 size-full object-cover"
								/>
								<span className="type-label">
									{plural(d.count, "tour", "tours")}
								</span>
								<strong className="font-display text-h3">{d.name}</strong>
							</WfLink>
						))}
					</div>
				</Section>

				<Section aria-labelledby="how-h">
					<SectionHeader id="how-h" title="Cómo funciona" />
					<ol className="grid grid-cols-1 gap-6 lg:grid-cols-3">
						{STEPS.map((x, i) => (
							<li key={x.title}>
								<Card className="h-full gap-3 px-6">
									<span className="font-display text-h1" aria-hidden>
										{String(i + 1).padStart(2, "0")}
									</span>
									<H4>{x.title}</H4>
									<p className="text-muted-foreground">{x.text}</p>
								</Card>
							</li>
						))}
					</ol>
				</Section>

				<Section aria-labelledby="rev-h">
					<div className="mb-6 flex flex-col gap-2 md:mb-8">
						<H2 id="rev-h">Lo que cuentan</H2>
						<p className="flex items-baseline gap-2">
							<b className="font-display text-h1">4,9</b>
							<span className="text-muted-foreground">
								de 5 · 1.248 opiniones verificadas
							</span>
						</p>
					</div>
					{/* Holds no links, so the rail itself takes focus for keyboard scrolling on phones. */}
					<Rail label="Opiniones" focusable>
						{REVIEWS.map((r) => (
							<ReviewCard key={r.name} rating={5} {...r} />
						))}
					</Rail>
				</Section>

				<Section id="grupos" aria-labelledby="grp-h">
					<div className="grid items-center gap-8 rounded-lg bg-muted p-6 md:p-12 lg:grid-cols-[1fr_auto]">
						<div className="flex flex-col gap-2">
							<H2 id="grp-h">¿Viajan en grupo o con tu empresa?</H2>
							<Lead>
								Armamos salidas a medida para colegios, equipos de trabajo y
								familias grandes, con fecha y recorrido a su gusto.
							</Lead>
						</div>
						<div className="flex flex-col gap-3">
							<WhatsAppButton
								phone={AGENCY.whatsapp}
								message="Hola, quiero cotizar un viaje para un grupo."
							/>
							<Button
								variant="outline"
								nativeButton={false}
								render={
									<a
										href={`mailto:${AGENCY.contact.email}?subject=Presupuesto%20para%20un%20grupo`}
									/>
								}
							>
								Pedir presupuesto
							</Button>
						</div>
					</div>
				</Section>
				<WhatsAppButton phone={AGENCY.whatsapp} floating className="lg:hidden">
					Consultar por WhatsApp
				</WhatsAppButton>
			</div>
		</Page>
	);
}
