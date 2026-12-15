import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, Mail } from "lucide-react";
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
import { Page, TourCardFor, useCatalog } from "#/components/site";
import { Button } from "#/components/ui/button";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "#/components/ui/accordion";
import { Card } from "#/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import {
	ButtonLink,
	decimal,
	formatDate,
	formatNumber,
	Icon,
	plural,
	ReviewCard,
	SearchBar,
	WfLink,
	WhatsAppButton,
	waHref,
} from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import { PHOTOS } from "#/data/photos";
import { suggestions, TYPES } from "#/lib/catalog";
import {
	facetCount,
	nextDeparture,
	results,
	toFilters,
	toSearch,
	whenInfo,
} from "#/lib/search";

const HOME = AGENCY.home;
const RATING = HOME.rating && {
	score: decimal(HOME.rating.score),
	// "1.248 opiniones en Google": where they come from, when the agency says.
	text: `${formatNumber(HOME.rating.count)} opiniones${HOME.rating.source ? ` en ${HOME.rating.source}` : ""}`,
};

// The rating leads the trust row; the rest is the agency's own copy.
const TRUST = [
	...(RATING
		? [
				{
					icon: "star" as const,
					title: `${RATING.score} de 5`,
					text: RATING.text,
				},
			]
		: []),
	...HOME.trust,
];

const HERO = PHOTOS[HOME.heroPhoto][0];

export default function HomePage() {
	const navigate = useNavigate();
	const { tours } = useCatalog();
	// Each tile links to a search and shows exactly how many results that search returns.
	const destinations = HOME.destinations.map((d) => ({
		...d,
		count: results(toFilters(d.search), tours).length,
		href: `/salidas?${new URLSearchParams(d.search)}`,
	}));
	// The featured departure comes from the same data as the cards and the booking panel.
	const heroTour = tours.find((t) => t.id === HOME.heroTour) || tours[0];
	const heroDep = heroTour && nextDeparture(heroTour, { who: 2 });
	// "Cuándo" counts on the home page: every tour, for the default group of 2.
	const when = whenInfo(toFilters({}), tours);
	const [types, setTypes] = useState<string[]>([]);
	// Cards that come in from a filter change fade in; the first render doesn't animate.
	const [filtered, setFiltered] = useState(false);
	// "Próximas salidas" means soonest first: the same rules as /salidas sorted by next departure,
	// so the chip counts match what the chips show.
	const f = { ...toFilters({ orden: "date" }), types };
	const list = results(f, tours).slice(0, 6);
	const opts = TYPES.map((o) => ({
		value: o.value,
		label: o.label,
		count: facetCount(f, "types", (t) => t.types.includes(o.value), tours),
	}));
	return (
		<Page current="">
			<div className="container-page">
				<section
					aria-labelledby="hero-h"
					className="grid items-center gap-8 pt-8 lg:grid-cols-2 lg:gap-x-16 lg:pt-12"
				>
					<div className="flex flex-col gap-6">
						<div className="flex flex-col gap-4">
							<Eyebrow>{HOME.eyebrow}</Eyebrow>
							{/* Line height 1.04 (not the display 0.92) leaves room between the lines for the highlight. */}
							<h1
								id="hero-h"
								className="font-display text-display-xl leading-[1.04]"
							>
								{HOME.title.text}{" "}
								{/* The highlight hugs the letters (cap height to just below the baseline) instead of
								    the font's taller glyph box, and "sin apuro" never splits across lines. */}
								<mark className="inline-block rounded-[0.14em] pt-[0.02em] pb-[0.06em] leading-[0.78] whitespace-nowrap">
									{HOME.title.highlight}
								</mark>
								{HOME.title.end}
							</h1>
						</div>
						<Lead>{HOME.lead}</Lead>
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
						{/* The featured tour, when the agency has one with dates (a new agency may have none yet). */}
						{heroTour && heroDep ? (
							<WfLink
								href={`/tours/${heroTour.id}`}
								className="absolute right-4 bottom-4 left-4 flex flex-col gap-1 rounded-md bg-card p-4 text-foreground no-underline shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:right-auto md:bottom-6 md:left-6 md:max-w-70"
							>
								<Eyebrow>Próxima salida · {formatDate(heroDep.date)}</Eyebrow>
								<strong className="font-display text-h3">
									{heroTour.title}
								</strong>
								{heroDep.status === "few" ? (
									<span className="text-small font-semibold text-brand-text">
										Quedan {heroDep.spotsLeft} lugares
									</span>
								) : heroDep.status === "guaranteed" ? (
									<span className="text-small font-semibold text-lagoon">
										Salida garantizada
									</span>
								) : null}
							</WfLink>
						) : null}
					</div>
					<SearchBar
						className="lg:col-span-2"
						suggestions={suggestions(tours)}
						when={when}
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
							<Eyebrow>{HOME.season}</Eyebrow>
							<H2 id="next-h">Próximas salidas</H2>
						</div>
						{/* Carries the chosen types over, so "all" means all of what they're looking at. */}
						<ButtonLink
							href={
								types.length ? `/salidas?tipo=${types.join(",")}` : "/salidas"
							}
							variant="outline"
						>
							Ver todas las salidas
							<ArrowRight data-icon="inline-end" />
						</ButtonLink>
					</div>
					{/* One row that scrolls to the screen's edges on phones. "Todas" is on when nothing is
					    picked and clears the picks; the rest add up. Fill alone shows what's on, so chips keep
					    their width and the row never shifts. */}
					<ToggleGroup
						variant="chip"
						multiple
						aria-label="Filtrar por tipo de experiencia"
						value={types.length ? types : ["all"]}
						onValueChange={(v) => {
							const next =
								v.includes("all") && types.length
									? []
									: v.filter((x) => x !== "all");
							setTypes(next);
							setFiltered(true);
						}}
						className="-mx-(--gutter-page) mb-5 w-auto max-w-none scroll-px-(--gutter-page) overflow-x-auto px-(--gutter-page) py-1 [scrollbar-width:none] lg:mx-0 lg:px-0"
					>
						<ToggleGroupItem value="all">Todas</ToggleGroupItem>
						{opts
							// No tours, no chip (unless it's on, so it can be taken off).
							.filter((o) => o.count || types.includes(o.value))
							.map((o) => (
								<ToggleGroupItem
									key={o.value}
									value={o.value}
									aria-label={`${o.label}, ${plural(o.count, "tour", "tours")}`}
									className="group/chip"
								>
									{o.label}
									<span className="text-xs text-muted-foreground tabular-nums group-data-pressed/chip:text-background/70">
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
							<TourCardFor
								key={t.id}
								tour={t}
								className={
									filtered ? "motion-enter [--enter-duration:200ms]" : undefined
								}
							/>
						))}
					</Grid>
				</Section>

				<Section id="destinos" aria-labelledby="dest-h">
					<SectionHeader id="dest-h" title="Destinos" />
					<div className="-mx-(--gutter-page) flex snap-x snap-mandatory scroll-px-(--gutter-page) gap-4 overflow-x-auto px-(--gutter-page) [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-6 lg:overflow-visible lg:px-0">
						{destinations.map((d) => (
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
						{HOME.steps.map((x, i) => (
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
						{RATING ? (
							<p className="flex flex-wrap items-center gap-x-3 gap-y-1">
								<b className="font-display text-h1">{RATING.score}</b>
								<span
									className="stars"
									aria-hidden
									style={
										{
											"--filled": `${(HOME.rating?.score ?? 0) * 20}px`,
										} as React.CSSProperties
									}
								/>
								<span className="text-muted-foreground">
									de 5 · {RATING.text}
								</span>
							</p>
						) : null}
					</div>
					{/* Each names the tour it's about and links to it: the next step after reading one. The
					    stars are left to the summary above, so the cards lead with the trip. */}
					<Rail label="Opiniones">
						{HOME.reviews.map((r) => {
							const t = tours.find((x) => x.id === r.tour);
							return (
								<ReviewCard
									key={r.name}
									{...r}
									tour={t && { title: t.title, href: `/tours/${t.id}` }}
								/>
							);
						})}
					</Rail>
				</Section>

				{/* Heading beside the questions on wide screens, so the answers aren't a narrow column next
				    to empty space; the way out for an unanswered question sits right under the heading. */}
				<Section
					id="preguntas"
					aria-labelledby="faq-h"
					className="grid gap-x-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
				>
					<SectionHeader
						id="faq-h"
						title="Preguntas frecuentes"
						className="lg:mb-0 lg:self-start"
						lead={
							<>
								¿No está la tuya?{" "}
								<a
									href={waHref(AGENCY.whatsapp, "Hola, tengo una consulta.")}
									target="_blank"
									rel="noopener noreferrer"
									className="font-semibold text-foreground underline underline-offset-4"
								>
									Escribinos por WhatsApp
								</a>
								.
							</>
						}
					/>
					{/* Answers stay in the page while closed (hidden="until-found"), so they're in the HTML and
					    the browser's find opens them. */}
					<Accordion>
						{AGENCY.faq.map((q) => (
							<AccordionItem key={q.title} value={q.title}>
								<AccordionTrigger>{q.title}</AccordionTrigger>
								<AccordionContent hiddenUntilFound>
									{q.content}
								</AccordionContent>
							</AccordionItem>
						))}
					</Accordion>
				</Section>

				<Section id="grupos" aria-labelledby="grp-h">
					<div className="grid items-center gap-8 rounded-lg bg-muted p-6 md:p-12 lg:grid-cols-[1fr_auto]">
						<div className="flex flex-col gap-2">
							<H2 id="grp-h">{HOME.groups.title}</H2>
							<Lead>{HOME.groups.lead}</Lead>
						</div>
						<div className="flex flex-col gap-3">
							<WhatsAppButton
								phone={AGENCY.whatsapp}
								message={HOME.groups.message}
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
								{/* Says it opens the mail app, so the tap doesn't surprise. */}
								<Mail aria-hidden />
								Pedir presupuesto por email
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
