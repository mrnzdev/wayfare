import { useNavigate, useRouter } from "@tanstack/react-router";
import {
	ArrowRight,
	ExternalLink,
	Heart,
	MapPin,
	Share2,
	Star,
	TriangleAlert,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
	Aside,
	Grid,
	H1,
	H3,
	Lead,
	Rail,
	Section,
	SectionHeader,
	Split,
	Stack,
} from "#/components/page";
import { badge, Page, TourCardFor, useCatalog } from "#/components/site";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "#/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "#/components/ui/breadcrumb";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/ui/tooltip";
import {
	BookingPanel,
	ButtonLink,
	cap,
	DepartureLine,
	formatMoney,
	Gallery,
	hasRoom,
	Icon,
	Includes,
	Itinerary,
	mapsHref,
	type Reservation,
	ReviewCard,
	RouteArt,
	RouteMap,
	StickyBookingBar,
	TONE,
	Turnstile,
	type TurnstileHandle,
	WfLink,
} from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import { related, type TourDetail } from "#/lib/catalog";
import { nextDeparture } from "#/lib/search";
import { forget, remember, SAVED, useStored } from "#/lib/stored";
import { cn } from "#/lib/utils";
import { holdSeats, joinWaitlist } from "#/server/bookings";

// Waitlist months: the tour's own season (from its first date, three months on), never a fixed list.
const monthName = new Intl.DateTimeFormat("es-UY", { month: "long" });
function waitlistMonths(first?: string) {
	const [y, m] = (first || "").split("-").map(Number);
	const months = y
		? Array.from({ length: 3 }, (_, i) => {
				const d = new Date(y, m - 1 + i, 1);
				return {
					value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
					label: cap(monthName.format(d)),
				};
			})
		: [];
	return [...months, { value: "any", label: "Cualquier mes" }];
}

// Why the seats couldn't be held (the date closed, it's full for the group, the group is too big).
export const AVISOS = ["fecha", "lugar", "grupo"] as const;
const AVISO_FOR = { gone: "fecha", full: "lugar", group: "grupo" } as const;
export type TourSearch = {
	salida?: string;
	personas?: number;
	aviso?: (typeof AVISOS)[number];
};

export default function TourPage({
	detail,
	search,
}: {
	detail: TourDetail;
	search?: TourSearch;
}) {
	const navigate = useNavigate();
	const router = useRouter();
	const human = useRef<TurnstileHandle>(null);
	// Reservar holds the seats first; checkout then fills in that held booking.
	async function reserve(r: Reservation) {
		const held = await holdSeats({
			data: {
				departureId: r.departure.id,
				adults: r.adults,
				children: r.children,
			},
		}).catch((e: Error) => {
			toast.error(
				e.message || "No pudimos guardar los lugares. Probá de nuevo.",
			);
			return null;
		});
		if (!held) return;
		if (held.ok) {
			await navigate({ to: "/checkout", search: { reserva: held.id } });
			return;
		}
		// Not held: say why above the dates, and reload them (someone may have just taken the seats).
		await navigate({
			to: "/tours/$slug",
			params: { slug: t.id },
			search: {
				personas: r.adults + r.children,
				salida: r.departure.id,
				aviso: AVISO_FOR[held.reason],
			},
			hash: "reservar",
			replace: true,
		});
		await router.invalidate();
	}
	const t = detail.tour;
	const soldOut = detail.departures.every((d) => d.status === "soldout");
	const [act, setAct] = useState(1);
	// The phone's sticky "Ver fechas" bar steps aside while the booking box itself is on screen:
	// it would only repeat it, and cover its lower part.
	const [panelShown, setPanelShown] = useState(false);
	useEffect(() => {
		const el = document.getElementById("reservar");
		if (!el) return;
		const io = new IntersectionObserver(
			([e]) => setPanelShown(e.isIntersecting),
			{ rootMargin: "0px 0px -96px 0px" },
		);
		io.observe(el);
		return () => io.disconnect();
	}, []);
	const saved = !!useStored(SAVED)?.includes(t.id);
	const firstDay = detail.itinerary.findIndex((d) => d.stop === act);
	const more = related(t, useCatalog().tours);
	const hasPhotos = detail.photos.length > 0;
	// A rating only shows once someone has rated the tour.
	const hasReviews = t.reviews > 0 && detail.reviews.length > 0;
	// The date to lead with: the one picked in the search, else the next with room for the group.
	const lead =
		detail.departures.find(
			(d) => d.id === search?.salida && d.status !== "soldout",
		) || nextDeparture(t, { who: search?.personas || 1 });
	// Only a date the group fits in (spots left, and the tour's group cap): otherwise the bar and
	// title row fall back to "desde".
	const who = search?.personas || 1;
	const next =
		lead && hasRoom(lead, who) && who <= t.groupSize ? lead : undefined;
	const share = () => {
		const data = { title: t.title, url: window.location.href };
		if (navigator.share) navigator.share(data).catch(() => {});
		// No share sheet (most desktops): copy the link, and say so.
		else
			(navigator.clipboard
				? navigator.clipboard.writeText(data.url)
				: Promise.reject()
			).then(
				() => toast("Enlace copiado"),
				() => toast("Copiá el enlace de la barra de direcciones"),
			);
	};
	const inlineLink =
		"inline-flex items-center gap-1 rounded-sm text-small font-semibold text-foreground underline decoration-line-strong underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
	const iconAction = (
		label: string,
		icon: React.ReactNode,
		props: React.ComponentProps<typeof Button>,
	) => (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button variant="ghost" size="icon" aria-label={label} {...props} />
				}
			>
				{icon}
			</TooltipTrigger>
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	);
	// Share and save: on the badge line, or as raised buttons over the photo on phones.
	const actions = (overPhoto: boolean) => {
		const cls = overPhoto
			? "bg-card text-foreground shadow-raised hover:bg-card"
			: undefined;
		return (
			<>
				{iconAction("Compartir", <Share2 className="size-5" />, {
					onClick: share,
					className: cls,
				})}
				{iconAction(
					"Guardar en favoritos",
					// Saving pops the heart (a fresh element, so @starting-style runs); removing just empties it.
					saved ? (
						<Heart
							key="on"
							className="motion-enter size-5 fill-current [--enter-duration:200ms] [--enter-opacity:1] [--enter-scale:0.8]"
						/>
					) : (
						<Heart key="off" className="size-5" />
					),
					{
						"aria-pressed": saved,
						onClick: () => {
							if (saved) forget(SAVED, t.id);
							else {
								remember(SAVED, t.id);
								toast("Guardado en Mis viajes", {
									action: {
										label: "Ver",
										onClick: () => navigate({ to: "/mis-viajes" }),
									},
								});
							}
						},
						className: cls,
					},
				)}
			</>
		);
	};
	return (
		// Room at the bottom for the sticky booking bar below desktop.
		<Page
			current="salidas"
			mainClass="max-lg:pb-[calc(var(--spacing)*24+var(--spacing-control-md))]"
		>
			<div className="container-page">
				<Breadcrumb aria-label="Ubicación">
					<BreadcrumbList>
						<BreadcrumbItem>
							<BreadcrumbLink render={<WfLink href="/" />}>
								Inicio
							</BreadcrumbLink>
						</BreadcrumbItem>
						<BreadcrumbSeparator>/</BreadcrumbSeparator>
						<BreadcrumbItem>
							<BreadcrumbLink
								render={
									<WfLink
										href={`/salidas?region=${encodeURIComponent(t.region)}`}
									/>
								}
							>
								{t.region}
							</BreadcrumbLink>
						</BreadcrumbItem>
						<BreadcrumbSeparator>/</BreadcrumbSeparator>
						<BreadcrumbItem>
							<BreadcrumbPage>{t.title}</BreadcrumbPage>
						</BreadcrumbItem>
					</BreadcrumbList>
				</Breadcrumb>
				{/* A tour without photos yet (new in the admin) shows its route art, not an empty mosaic. */}
				{hasPhotos ? (
					<Gallery
						title={t.title}
						actions={actions(true)}
						photos={detail.photos.map((p) => ({
							src: p.src,
							thumb: p.thumb,
							alt: p.alt,
							credit: (
								<>
									Foto:{" "}
									<a
										href={p.credit.page}
										target="_blank"
										rel="noopener noreferrer"
									>
										{p.credit.artist}
									</a>{" "}
									·{" "}
									<a
										href={p.credit.licenseUrl}
										target="_blank"
										rel="noopener noreferrer"
									>
										{p.credit.license}
									</a>
								</>
							),
						}))}
					/>
				) : (
					<div
						aria-hidden
						className={cn(
							"h-40 overflow-hidden rounded-lg md:h-56",
							TONE[t.tone],
						)}
					>
						<RouteArt title={t.title} />
					</div>
				)}
				<div className="mt-8 flex flex-wrap items-end justify-between gap-4">
					<div className="flex min-w-0 flex-1 flex-col gap-2">
						<H1 className="max-w-[16ch]">{t.title}</H1>
						<div className="mt-2 flex flex-wrap items-center gap-2">
							{soldOut ? (
								<Badge variant="outline">Agotado</Badge>
							) : (
								badge(t.badge)
							)}
							{hasReviews ? (
								<a className={`${inlineLink} ml-2`} href="#opiniones">
									<Star
										className="size-4 fill-current stroke-none"
										aria-hidden
									/>
									{t.rating.replace(".", ",")} · {t.reviews} opiniones
								</a>
							) : null}
							{/* Wider screens: on the badge line. Phones: over the photo (see Gallery). */}
							<div
								className={cn(
									"-my-2 ml-auto flex",
									hasPhotos && "max-md:hidden",
								)}
							>
								{actions(false)}
							</div>
						</div>
					</div>
					{/* Desktop: date, price and the way to book, before the booking box scrolls into view. */}
					{next ? (
						<div className="hidden items-center gap-6 border-l pl-6 lg:flex">
							<div className="flex flex-col gap-1">
								<DepartureLine departure={next} />
								<span className="font-display text-h3 whitespace-nowrap tabular-nums">
									{formatMoney(next.price)}
									<span className="font-sans text-small tracking-normal text-muted-foreground">
										{" "}
										por persona
									</span>
								</span>
							</div>
							<ButtonLink href="#reservar">
								Ver fechas
								<ArrowRight data-icon="inline-end" />
							</ButtonLink>
						</div>
					) : null}
				</div>
				<ul
					aria-label="Datos del tour"
					// Phones: two columns instead of five rows.
					className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 border-y py-4 max-md:text-small md:flex md:flex-wrap md:gap-x-8"
				>
					{detail.facts.map((f) => (
						<li key={f.icon} className="flex items-start gap-2 md:items-center">
							<Icon
								name={f.icon}
								className="size-5 shrink-0 text-muted-foreground"
							/>
							{f.text}
						</li>
					))}
				</ul>
				{/* In the HTML the booking box follows the intro, so phones reach the dates on the second
				    screen instead of after the whole page; on wide screens the grid puts it in its own
				    column beside everything, as before. */}
				<Split className="lg:gap-y-12">
					<Lead className="text-foreground lg:col-start-1 lg:row-start-1">
						{detail.intro}
					</Lead>
					<Aside
						id="reservar"
						aria-label="Reserva"
						className="scroll-mt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1"
					>
						{search?.aviso ? (
							<Alert>
								<TriangleAlert />
								<AlertTitle>
									{search.aviso === "grupo"
										? `Este tour es para grupos de hasta ${t.groupSize} personas`
										: "Esa fecha ya no está disponible"}
								</AlertTitle>
								<AlertDescription>
									{search.aviso === "grupo"
										? "Para un grupo más grande, escribinos y lo armamos a medida."
										: search.aviso === "lugar"
											? `La salida que elegiste ya no tiene lugar para ${search.personas === 1 ? "1 persona" : `${search.personas} personas`}. Elegí otra fecha.`
											: "La salida de tu link ya no está en el calendario. Elegí otra fecha."}
								</AlertDescription>
							</Alert>
						) : null}
						<BookingPanel
							tourName={t.title}
							priceFrom={t.price}
							installments={detail.installments}
							assurance={`Pagás al reservar con Mercado Pago, hasta ${AGENCY.policy.installments} cuotas sin recargo.`}
							childPrice={detail.childPrice}
							whatsapp={AGENCY.whatsapp}
							departures={detail.departures}
							defaultDeparture={search?.salida}
							defaultAdults={search?.personas}
							waitingCount={detail.waitingCount}
							alternativesHref="#parecidas"
							months={waitlistMonths(detail.departures[0]?.date)}
							onJoin={async (d) => {
								try {
									const token = await human.current?.token();
									return await joinWaitlist({
										data: { ...d, tourId: t.id, token },
									});
								} finally {
									human.current?.reset();
								}
							}}
							challenge={<Turnstile ref={human} action="waitlist" />}
							onReserve={reserve}
						/>
					</Aside>
					<Stack className="lg:col-start-1 lg:row-start-2">
						<section aria-labelledby="rec-h" className="flex flex-col gap-6">
							<H3 id="rec-h">Recorrido</H3>
							<RouteMap
								stops={detail.stops}
								active={act}
								onStopSelect={setAct}
								height={340}
							/>
							<Itinerary
								days={detail.itinerary.map((d, i) => ({
									...d,
									active: i === firstDay,
								}))}
							/>
						</section>
						<section aria-labelledby="inc-h" className="flex flex-col gap-6">
							<H3 id="inc-h">Qué incluye</H3>
							<Includes included={detail.included} excluded={detail.excluded} />
						</section>
						<section aria-labelledby="meet-h" className="flex flex-col gap-6">
							<H3 id="meet-h">Punto de encuentro</H3>
							<Card className="flex-row gap-4 px-6">
								<MapPin
									className="mt-0.5 size-6 shrink-0 text-muted-foreground"
									aria-hidden
								/>
								<div>
									<strong className="block font-semibold">
										{detail.meeting.title}
									</strong>
									<p className="mt-1 text-muted-foreground">
										{detail.meeting.text}
									</p>
									<a
										className={`${inlineLink} mt-3`}
										href={mapsHref(detail.meeting.map)}
										target="_blank"
										rel="noopener noreferrer"
									>
										Abrir en el mapa
										<ExternalLink className="size-4" aria-hidden />
									</a>
								</div>
							</Card>
						</section>
						{hasReviews ? (
							<section
								id="opiniones"
								aria-labelledby="op-h"
								className="flex scroll-mt-6 flex-col gap-6"
							>
								<div className="flex flex-col gap-2">
									<H3 id="op-h">Opiniones</H3>
									<p className="flex items-baseline gap-2">
										<b className="font-display text-h1">
											{t.rating.replace(".", ",")}
										</b>
										<span className="text-muted-foreground">
											de 5 · {t.reviews} opiniones
										</span>
									</p>
								</div>
								<Grid two>
									{detail.reviews.map((r) => (
										<ReviewCard key={r.name} {...r} />
									))}
								</Grid>
								{/* Say what is shown, so "128 opiniones" doesn't read as a missing list.
							    ponytail: add "Ver más opiniones" (paged) once the reviews API exists. */}
								{t.reviews > detail.reviews.length ? (
									<p className="text-small text-muted-foreground">
										Destacamos {detail.reviews.length} de las {t.reviews}{" "}
										opiniones de viajeros de este tour.
									</p>
								) : null}
								<section
									aria-labelledby="faq-h"
									className="flex flex-col gap-6"
								>
									<H3 id="faq-h">Preguntas frecuentes</H3>
									<Accordion>
										{detail.faq.map((q) => (
											<AccordionItem key={q.title} value={q.title}>
												<AccordionTrigger>{q.title}</AccordionTrigger>
												<AccordionContent hiddenUntilFound>
													{q.content}
												</AccordionContent>
											</AccordionItem>
										))}
									</Accordion>
								</section>
							</section>
						) : null}
					</Stack>
				</Split>
				{more.length ? (
					<Section id="parecidas" aria-labelledby="more-h">
						<SectionHeader
							id="more-h"
							title={
								soldOut
									? "Salidas parecidas con lugar"
									: "También te puede gustar"
							}
						/>
						<Rail>
							{more.map((x) => (
								<TourCardFor key={x.id} tour={x} />
							))}
						</Rail>
					</Section>
				) : null}
				<StickyBookingBar
					hidden={panelShown}
					priceFrom={t.price}
					departure={next}
					note={soldOut ? "agotado" : undefined}
					whatsapp={AGENCY.whatsapp}
					message={`Hola, quiero consultar por ${t.title}.`}
					cta={{ label: soldOut ? "Avisame" : "Ver fechas", href: "#reservar" }}
				/>
			</div>
		</Page>
	);
}
