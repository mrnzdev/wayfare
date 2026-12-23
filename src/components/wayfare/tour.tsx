import { ClientOnly } from "@tanstack/react-router";
import {
	CalendarDays,
	Check,
	ChevronLeft,
	ChevronRight,
	LayoutGrid,
	Minus,
	Star,
	X,
} from "lucide-react";
import { lazy, type ReactNode, Suspense, useEffect, useState } from "react";
import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import {
	Carousel,
	type CarouselApi,
	CarouselContent,
	CarouselItem,
} from "#/components/ui/carousel";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "#/components/ui/dialog";
import { Skeleton } from "#/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { cn } from "#/lib/utils";
import type { Departure } from "./booking";
import { type Currency, decimal, formatDate, formatMoney, plural } from "./lib";
import { WfLink } from "./link";

export type Tone = "brand" | "lagoon" | "citron" | "sky" | "ink";

// Art backgrounds behind photos (and placeholders when a tour has no photo yet).
export const TONE: Record<Tone, string> = {
	brand: "bg-brand text-on-brand",
	lagoon: "bg-lagoon text-on-lagoon",
	citron: "bg-citron text-on-citron",
	sky: "bg-sky text-on-sky",
	ink: "bg-inverse text-on-inverse",
};

function seed(s: string) {
	let n = 7;
	for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) % 9973;
	return n;
}

// Placeholder art when there is no photo: a route line generated from the title, so each card differs.
export function RouteArt({ title }: { title: string }) {
	const n = seed(title);
	const y1 = 150 + (n % 40);
	const y2 = 70 + (n % 50);
	const y3 = 120 - (n % 30);
	const d = `M40 ${y1} C 110 ${y1 - 90}, 160 ${y2 + 80}, 210 ${y2} S 300 ${y3 + 60}, 360 ${y3}`;
	return (
		<svg
			viewBox="0 0 400 300"
			preserveAspectRatio="xMidYMid slice"
			aria-hidden
			className="size-full"
		>
			<path
				d={d}
				fill="none"
				stroke="currentColor"
				strokeWidth={2.5}
				strokeDasharray="2 9"
				strokeLinecap="round"
			/>
			<circle cx={40} cy={y1} r={6} fill="currentColor" />
			<circle cx={210} cy={y2} r={6} fill="currentColor" />
			<circle
				cx={360}
				cy={y3}
				r={11}
				fill="none"
				stroke="currentColor"
				strokeWidth={2.5}
			/>
			<circle cx={360} cy={y3} r={5} fill="currentColor" />
		</svg>
	);
}

export type TourCardProps = {
	title: string;
	place: string;
	price: number | string;
	currency?: Currency;
	days?: number;
	groupSize?: number;
	pace?: string;
	rating?: string;
	reviews?: number;
	tag?: ReactNode;
	tone?: Tone;
	image?: string;
	imageAlt?: string;
	href?: string;
	soldOut?: boolean;
	layout?: "card" | "row";
	/** The departure to show (first with room in the searched month); its status replaces scarcity badges. */
	departure?: Departure;
	/** How many other dates the tour has, shown as "+N fechas". */
	moreDates?: number;
	/** Group size from the search, to show the total next to the per-person price. */
	people?: number;
	active?: boolean;
	onMouseEnter?: () => void;
	onMouseLeave?: () => void;
	onFocus?: () => void;
	onBlur?: () => void;
	className?: string;
};

function Rating({ rating, reviews }: { rating?: string; reviews?: number }) {
	// A score only means something once someone has rated the tour.
	if (!rating || !reviews) return null;
	return (
		<span
			className="inline-flex shrink-0 items-center gap-1 text-small font-semibold tabular-nums"
			role="img"
			aria-label={`${decimal(rating)} de 5${reviews ? `, ${plural(reviews, "opinión", "opiniones")}` : ""}`}
		>
			<Star className="size-3.5 fill-current stroke-none" aria-hidden />
			{decimal(rating)}
			{reviews ? (
				<span className="font-normal text-muted-foreground">({reviews})</span>
			) : null}
		</span>
	);
}

function Price(p: {
	price: number | string;
	currency?: Currency;
	muted?: boolean;
	people?: number;
}) {
	return (
		<span className="flex flex-col">
			<span
				className={cn(
					"inline-flex items-baseline gap-1 font-display text-h3 whitespace-nowrap tabular-nums",
					p.muted && "text-muted-foreground",
				)}
			>
				<small className="font-sans text-small tracking-normal text-muted-foreground">
					desde
				</small>
				{formatMoney(p.price, p.currency)}
			</span>
			{/* The total for the group they searched, so checkout holds no surprise. */}
			{p.people && p.people > 1 ? (
				<span className="text-small text-muted-foreground tabular-nums">
					{formatMoney(Number(p.price) * p.people, p.currency)} para {p.people}
				</span>
			) : null}
		</span>
	);
}

// When it leaves, and whether there is room: the deciding facts for a scheduled tour.
function NextDate(p: { departure: Departure; moreDates?: number }) {
	const d = p.departure;
	const status =
		d.status === "soldout"
			? { text: "Agotada", cls: "text-muted-foreground" }
			: d.status === "few"
				? {
						text:
							d.spotsLeft === 1
								? "Queda 1 lugar"
								: `Quedan ${d.spotsLeft} lugares`,
						cls: "font-semibold text-brand-text",
					}
				: d.status === "guaranteed"
					? { text: "Garantizada", cls: "font-semibold text-lagoon" }
					: null;
	const date = formatDate(d.date);
	return (
		<p className="flex items-start gap-2 text-small">
			<CalendarDays
				className="mt-0.5 size-4 shrink-0 text-muted-foreground"
				aria-hidden
			/>
			<span className="min-w-0">
				<span className="sr-only">Próxima salida: </span>
				<span className="font-semibold">
					{date.charAt(0).toUpperCase() + date.slice(1)}
				</span>
				{status ? <span className={status.cls}> · {status.text}</span> : null}
				{p.moreDates ? (
					<span className="text-muted-foreground">
						{" "}
						· +{p.moreDates} {p.moreDates === 1 ? "fecha" : "fechas"}
					</span>
				) : null}
			</span>
		</p>
	);
}

// The title carries the link and stretches over the whole card (after:inset-0), so screen
// readers hear one meaningful link instead of the card's entire contents.
function Title(p: { href?: string; title: string; className?: string }) {
	return (
		<h3 className={cn("font-display text-h3", p.className)}>
			{p.href ? (
				<WfLink
					href={p.href}
					className="text-foreground no-underline decoration-2 underline-offset-4 outline-none group-hover/tour:underline after:absolute after:inset-0 after:z-10 after:rounded-[inherit]"
				>
					{p.title}
				</WfLink>
			) : (
				p.title
			)}
		</h3>
	);
}

// Keyboard focus lands on the title link; the ring goes around the whole card.
const focusRing =
	"has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-ring";
const artRadius = "rounded-[calc(var(--radius-lg)-var(--spacing)*2)]";

export function TourCard(p: TourCardProps) {
	const tone = TONE[p.tone || "brand"];
	const art = p.image ? (
		<img
			src={p.image}
			alt={p.imageAlt || ""}
			loading="lazy"
			decoding="async"
			className={cn(
				"absolute inset-0 size-full object-cover transition-transform duration-300 ease-wf",
				"group-hover/tour:scale-[1.03] motion-reduce:group-hover/tour:scale-100",
				p.soldOut && "opacity-45",
			)}
		/>
	) : (
		<div className={cn("absolute inset-0", p.soldOut && "opacity-45")}>
			<RouteArt title={p.title} />
		</div>
	);
	const events = {
		onMouseEnter: p.onMouseEnter,
		onMouseLeave: p.onMouseLeave,
		onFocus: p.onFocus,
		onBlur: p.onBlur,
	};
	const rating = <Rating rating={p.rating} reviews={p.reviews} />;

	if (p.layout === "row") {
		// Compact horizontal card for map views and popups.
		const meta = [
			p.days && plural(p.days, "día", "días"),
			p.groupSize && `hasta ${p.groupSize} personas`,
		]
			.filter(Boolean)
			.join(" · ");
		return (
			// A soft surface (no outline, no shadow) so it stands apart from the map; the ring marks the
			// row whose pin is hovered or selected.
			<Card
				{...events}
				className={cn(
					"group/tour relative flex-row gap-4 rounded-lg p-2 pr-4 ring-0 transition-shadow duration-150 hover:ring-2 hover:ring-foreground",
					focusRing,
					p.active && "ring-2 ring-foreground",
					p.className,
				)}
			>
				<div
					className={cn(
						"relative min-h-28 w-28 shrink-0 self-stretch overflow-hidden",
						artRadius,
						tone,
					)}
				>
					{art}
				</div>
				<div className="flex min-w-0 flex-1 flex-col gap-1 py-2">
					<div className="flex min-h-6 items-center justify-between gap-2">
						<span className="type-label text-muted-foreground">{p.place}</span>
						{p.soldOut ? <Badge>Agotado</Badge> : rating}
					</div>
					<Title href={p.href} title={p.title} />
					{meta ? (
						<p className="text-small text-muted-foreground">{meta}</p>
					) : null}
					{p.departure ? (
						<NextDate departure={p.departure} moreDates={p.moreDates} />
					) : null}
					<div className="mt-auto pt-1">
						<Price
							price={p.price}
							currency={p.currency}
							muted={p.soldOut}
							people={p.people}
						/>
					</div>
				</div>
			</Card>
		);
	}

	const meta = [
		p.days && plural(p.days, "día", "días"),
		p.groupSize && `hasta ${p.groupSize} personas`,
		p.pace,
	]
		.filter(Boolean)
		.join(" · ");
	// No box: a rounded photo and clean type on the page. Hover zooms the photo and underlines the title.
	return (
		<article
			{...events}
			className={cn(
				"group/tour relative flex h-full flex-col gap-3 rounded-lg",
				focusRing,
				p.className,
			)}
		>
			<div
				className={cn("relative aspect-4/3 overflow-hidden rounded-lg", tone)}
			>
				{art}
				{p.soldOut ? (
					<span className="absolute top-3 left-3">
						<Badge variant="raised">Agotado</Badge>
					</span>
				) : p.tag ? (
					<span className="absolute top-3 left-3">{p.tag}</span>
				) : null}
			</div>
			<div className="flex flex-1 flex-col gap-1.5">
				<div className="flex items-center justify-between gap-3">
					<span className="type-label truncate text-muted-foreground">
						{p.place}
					</span>
					{rating}
				</div>
				{/* Up to two lines; prices still line up across a row because they sit at the bottom. */}
				<Title href={p.href} title={p.title} className="line-clamp-2" />
				{meta ? (
					<p className="text-small text-muted-foreground">{meta}</p>
				) : null}
				{p.departure ? (
					<NextDate departure={p.departure} moreDates={p.moreDates} />
				) : null}
				<div className="mt-auto pt-2">
					<Price
						price={p.price}
						currency={p.currency}
						muted={p.soldOut}
						people={p.people}
					/>
				</div>
			</div>
		</article>
	);
}

// Same boxes as TourCard, so nothing shifts when data arrives.
export function TourCardSkeleton() {
	return (
		<div className="pointer-events-none flex h-full flex-col gap-3" aria-hidden>
			<Skeleton className="aspect-4/3 rounded-lg" />
			<div className="flex flex-1 flex-col gap-1.5">
				<div className="flex items-center justify-between">
					<Skeleton className="h-3 w-2/5" />
					<Skeleton className="h-3.5 w-14" />
				</div>
				<Skeleton className="my-1 h-5 w-3/4" />
				<Skeleton className="h-3.5 w-3/4" />
				<Skeleton className="h-3.5 w-3/5" />
				<div className="mt-auto pt-2">
					<Skeleton className="h-5 w-28" />
				</div>
			</div>
		</div>
	);
}

export type ItineraryDay = {
	day?: number;
	place?: string;
	title: string;
	text?: string;
	stay?: string;
	active?: boolean;
};
export function Itinerary(p: { days: ItineraryDay[]; className?: string }) {
	return (
		<ol className={p.className}>
			{p.days.map((d, i) => (
				<li
					key={d.title}
					aria-current={d.active ? "step" : undefined}
					className="group/day relative grid grid-cols-[24px_minmax(0,1fr)] gap-x-4 pb-6 last:pb-0"
				>
					{/* Dashed line to the next stop */}
					<span
						aria-hidden
						className="absolute top-6 bottom-0 left-[11px] border-l-2 border-dashed border-line-strong opacity-50 group-last/day:hidden"
					/>
					<span
						aria-hidden
						className={cn(
							"mt-1 ml-1 size-4 rounded-full border-[2.5px] border-line-strong bg-card",
							d.active &&
								"border-brand bg-brand shadow-[0_0_0_4px_var(--paper),0_0_0_6px_var(--brand)]",
						)}
					/>
					<div>
						<span className="type-label block text-muted-foreground">
							Día {String(d.day || i + 1).padStart(2, "0")}
							{d.place ? ` · ${d.place}` : ""}
						</span>
						<h3 className="mt-1 font-display text-h3">{d.title}</h3>
						{d.text ? (
							<p className="mt-1 max-w-[60ch] text-muted-foreground">
								{d.text}
							</p>
						) : null}
						{d.stay ? (
							<Badge className="mt-3 h-auto min-h-6 py-1 whitespace-normal">
								Alojamiento · {d.stay}
							</Badge>
						) : null}
					</div>
				</li>
			))}
		</ol>
	);
}

export function Includes(p: {
	included: string[];
	excluded?: string[];
	includedTitle?: string | false;
	excludedTitle?: string;
	className?: string;
}) {
	const list = (title: string | null, items: string[], ok: boolean) => (
		<div>
			{title ? (
				<h3 className="type-label mb-3 text-muted-foreground">{title}</h3>
			) : null}
			<ul className="flex flex-col gap-3">
				{items.map((t) => (
					<li key={t} className="flex gap-3">
						<span
							aria-hidden
							className={cn(
								"mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
								ok
									? "bg-lagoon text-on-lagoon"
									: "bg-muted text-muted-foreground",
							)}
						>
							{ok ? (
								<Check className="size-3.5" strokeWidth={2.5} />
							) : (
								<Minus className="size-3.5" strokeWidth={2.5} />
							)}
						</span>
						<span>
							{/* Only needed to tell the two lists apart (a packing list has just one). */}
							{p.excluded?.length ? (
								<span className="sr-only">
									{ok ? "Incluido: " : "No incluido: "}
								</span>
							) : null}
							{t}
						</span>
					</li>
				))}
			</ul>
		</div>
	);
	return (
		<div
			className={cn(
				"grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-6",
				p.className,
			)}
		>
			{list(
				p.includedTitle === false ? null : p.includedTitle || "Incluye",
				p.included,
				true,
			)}
			{p.excluded?.length
				? list(p.excludedTitle || "No incluye", p.excluded, false)
				: null}
		</div>
	);
}

export function ReviewCard(p: {
	quote: string;
	name: string;
	origin?: string;
	date?: string;
	rating?: number;
	/** The tour it's about, as a link above the quote. */
	tour?: { title: string; href: string };
	className?: string;
}) {
	const initials = p.name
		.split(/\s+/)
		.map((s) => s[0])
		.slice(0, 2)
		.join("")
		.toUpperCase();
	const n = Math.round(p.rating || 0);
	return (
		<Card className={cn("h-full px-6", p.className)}>
			<figure className="flex flex-1 flex-col gap-4">
				{p.rating ? (
					<span
						className="stars"
						role="img"
						aria-label={`${decimal(p.rating)} de 5 estrellas`}
						style={{ "--filled": `${n * 20}px` } as React.CSSProperties}
					/>
				) : null}
				{p.tour ? (
					<WfLink
						href={p.tour.href}
						className="self-start text-small font-semibold text-muted-foreground no-underline underline-offset-4 transition-colors hover:text-foreground hover:underline"
					>
						{p.tour.title}
					</WfLink>
				) : null}
				<blockquote className="flex-1">
					<p className="font-display text-h3">{p.quote}</p>
				</blockquote>
				<figcaption className="flex items-center gap-3">
					<Avatar size="lg" aria-hidden>
						<AvatarFallback className="bg-sky font-semibold text-on-sky">
							{initials}
						</AvatarFallback>
					</Avatar>
					<span className="flex flex-col">
						<span className="font-semibold">{p.name}</span>
						<span className="text-small text-muted-foreground">
							{[p.origin, p.date].filter(Boolean).join(" · ")}
						</span>
					</span>
				</figcaption>
			</figure>
		</Card>
	);
}

// thumb: smaller rendition for tiles and the phone carousel; credit: shown in the lightbox.
export type Photo = {
	src: string;
	alt: string;
	thumb?: string;
	credit?: ReactNode;
};

const GRID: Record<number, string> = {
	1: "grid-cols-1",
	2: "grid-cols-[2fr_1fr] *:nth-2:row-span-2",
	3: "grid-cols-[2fr_1fr]",
	4: "grid-cols-[2fr_1fr_1fr]",
	5: "grid-cols-[2fr_1fr_1fr]",
};

// Marks a gallery tile as loaded; the ref catches photos that finished before hydration.
const loaded = (img: HTMLImageElement | null) => {
	if (img?.complete) img.parentElement?.setAttribute("data-loaded", "");
};

export function Gallery(p: {
	photos: Photo[];
	title?: string;
	/** Phones (below md): buttons over the photo's top corner (share, save), so they don't need a row of their own. */
	actions?: ReactNode;
	className?: string;
}) {
	const photos = p.photos;
	const total = photos.length;
	const show = photos.slice(0, 5);
	const [open, setOpen] = useState(false);
	const [start, setStart] = useState(0);
	const [strip, setStrip] = useState<CarouselApi>();
	const [cur, setCur] = useState(0);
	useEffect(() => {
		if (!strip) return;
		const on = () => setCur(strip.selectedScrollSnap());
		strip.on("select", on);
		return () => {
			strip.off("select", on);
		};
	}, [strip]);
	const view = (i: number) => {
		setStart(i);
		setOpen(true);
	};
	const label = (i: number) =>
		`Ver foto ${i + 1} de ${total}${photos[i].alt ? `: ${photos[i].alt}` : ""}`;
	// Tiles shimmer (the Skeleton look) until their photo loads, instead of sitting as empty boxes.
	const tile =
		"relative block cursor-zoom-in overflow-hidden bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring not-data-loaded:bg-[linear-gradient(90deg,transparent_0,var(--paper-raised)_50%,transparent_100%)] not-data-loaded:bg-size-[200%_100%] not-data-loaded:bg-no-repeat not-data-loaded:animate-shimmer motion-reduce:animate-none";
	return (
		<div className={cn("@container relative", p.className)}>
			{/* Desktop: mosaic */}
			<div
				className={cn(
					// Capped so the title and price still make the first screen on laptops.
					"hidden aspect-[2.2/1] max-h-[min(52dvh,480px)] w-full grid-rows-2 gap-2 overflow-hidden rounded-lg @min-[720px]:grid",
					GRID[show.length] || GRID[5],
				)}
			>
				{show.map((x, i) => (
					<button
						key={x.src}
						type="button"
						className={cn(tile, "group/tile", i === 0 && "row-span-2")}
						onClick={() => view(i)}
						aria-label={label(i)}
					>
						<img
							src={i ? x.thumb || x.src : x.src}
							// The cover offers both sizes: a phone (where this mosaic is hidden) then picks the
							// small one the carousel already shows, instead of fetching the full photo too.
							srcSet={
								!i && x.thumb ? `${x.thumb} 800w, ${x.src} 1600w` : undefined
							}
							sizes={
								!i && x.thumb ? "(min-width: 720px) 50vw, 100vw" : undefined
							}
							alt=""
							loading={i ? "lazy" : "eager"}
							decoding="async"
							ref={loaded}
							onLoad={(e) => loaded(e.currentTarget)}
							className="size-full object-cover transition-transform duration-300 ease-wf group-hover/tile:scale-[1.03]"
						/>
						{i === show.length - 1 && total > 1 ? (
							<span
								aria-hidden
								className="absolute right-4 bottom-4 inline-flex h-control-sm items-center gap-2 rounded-pill bg-card px-4 text-small font-semibold text-foreground shadow-raised"
							>
								<LayoutGrid className="size-4" />
								Ver las {total} fotos
							</span>
						) : null}
					</button>
				))}
			</div>

			{p.actions ? (
				<div className="absolute top-3 right-3 z-10 flex gap-2 md:hidden">
					{p.actions}
				</div>
			) : null}

			{/* Phones: swipeable strip */}
			<Carousel setApi={setStrip} className="@min-[720px]:hidden">
				<CarouselContent className="-ml-0 rounded-lg">
					{photos.map((x, i) => (
						<CarouselItem key={x.src} className="pl-0">
							<button
								type="button"
								className={cn(tile, "aspect-4/3 w-full")}
								onClick={() => view(i)}
								aria-label={label(i)}
							>
								<img
									src={x.thumb || x.src}
									alt=""
									loading={i ? "lazy" : "eager"}
									decoding="async"
									ref={loaded}
									onLoad={(e) => loaded(e.currentTarget)}
									className="size-full object-cover"
								/>
							</button>
						</CarouselItem>
					))}
				</CarouselContent>
				<Badge
					variant="raised"
					aria-hidden
					className="pointer-events-none absolute right-4 bottom-4"
				>
					{cur + 1} / {total}
				</Badge>
			</Carousel>

			<Lightbox
				photos={photos}
				title={p.title}
				open={open}
				onOpenChange={setOpen}
				start={start}
			/>
		</div>
	);
}

function Lightbox(p: {
	photos: Photo[];
	title?: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	start: number;
}) {
	const [api, setApi] = useState<CarouselApi>();
	const [idx, setIdx] = useState(p.start);
	const total = p.photos.length;
	useEffect(() => {
		if (!api) return;
		api.scrollTo(p.start, true);
		setIdx(p.start);
		const on = () => setIdx(api.selectedScrollSnap());
		api.on("select", on);
		return () => {
			api.off("select", on);
		};
	}, [api, p.start]);
	const ph = p.photos[idx];
	const nav =
		"size-control-md bg-white/10 text-[#f4f0e8] hover:bg-white/20 focus-visible:outline-citron";
	return (
		<Dialog open={p.open} onOpenChange={p.onOpenChange}>
			<DialogContent
				showCloseButton={false}
				className="flex h-dvh w-screen max-w-none flex-col gap-0 rounded-none bg-[rgb(11_10_9/0.95)] p-0 text-[#f4f0e8] ring-0 md:max-w-none"
				onKeyDown={(e) => {
					if (e.key === "ArrowRight") api?.scrollNext();
					else if (e.key === "ArrowLeft") api?.scrollPrev();
				}}
			>
				<div className="flex items-center justify-between py-4 pr-4 pl-6">
					<DialogTitle className="type-label pr-0 text-[#f4f0e8]">
						<span className="sr-only">
							Fotos{p.title ? ` de ${p.title}` : ""}:{" "}
						</span>
						<span aria-live="polite">
							{idx + 1} / {total}
						</span>
					</DialogTitle>
					<DialogClose
						render={<Button variant="ghost" size="icon" className={nav} />}
					>
						<X className="size-6" />
						<span className="sr-only">Cerrar galería</span>
					</DialogClose>
				</div>
				<Carousel
					setApi={setApi}
					opts={{ startIndex: p.start, loop: total > 1 }}
					className="relative min-h-0 flex-1"
				>
					<CarouselContent className="-ml-0 h-full">
						{p.photos.map((x) => (
							<CarouselItem
								key={x.src}
								className="flex h-full items-center justify-center pl-0"
							>
								<img
									src={x.src}
									alt={x.alt}
									className="max-h-[calc(100dvh-180px)] max-w-[min(1200px,calc(100%-2rem))] rounded-md object-contain"
								/>
							</CarouselItem>
						))}
					</CarouselContent>
					{total > 1 ? (
						<>
							<Button
								variant="ghost"
								size="icon"
								className={cn(
									nav,
									"absolute bottom-4 left-4 md:top-1/2 md:bottom-auto md:-mt-6",
								)}
								onClick={() => api?.scrollPrev()}
								aria-label="Foto anterior"
							>
								<ChevronLeft className="size-6" />
							</Button>
							<Button
								variant="ghost"
								size="icon"
								className={cn(
									nav,
									"absolute right-4 bottom-4 md:top-1/2 md:bottom-auto md:-mt-6",
								)}
								onClick={() => api?.scrollNext()}
								aria-label="Foto siguiente"
							>
								<ChevronRight className="size-6" />
							</Button>
						</>
					) : null}
				</Carousel>
				<DialogDescription
					render={<div />}
					className="mx-auto max-w-[60ch] px-4 pt-3 pb-8 text-center text-small text-[#b3ab9f]"
				>
					{ph?.alt}
					{ph?.credit ? (
						<small className="mt-1 block text-small text-[#8f877b] [&_a]:text-inherit [&_a]:underline">
							{ph.credit}
						</small>
					) : null}
				</DialogDescription>
			</DialogContent>
		</Dialog>
	);
}

export type RouteStop = {
	name: string;
	lat: number;
	lng: number;
	day?: string;
};
// MapLibre loads on the client in its own chunk (see TourMap); the server renders a placeholder.
const RouteMapGL = lazy(() => import("./RouteMapGL"));

/** The tour's route on a map, with the stops as chips below (the keyboard path). */
export function RouteMap(p: {
	stops: RouteStop[];
	active?: number;
	defaultActive?: number;
	onStopSelect?: (i: number) => void;
	height?: number;
	className?: string;
}) {
	const [inner, setInner] = useState(p.defaultActive ?? 0);
	const act = p.active ?? inner;
	const set = (i: number) => {
		if (p.active == null) setInner(i);
		p.onStopSelect?.(i);
	};
	const height = p.height || 420;
	const placeholder = <Skeleton className="rounded-none" style={{ height }} />;
	return (
		<div className={cn("flex min-w-0 flex-col gap-4", p.className)}>
			<section
				aria-label={`Mapa del recorrido: ${p.stops.map((x) => x.name).join(", ")}`}
				className="overflow-hidden rounded-lg bg-muted shadow-[inset_0_0_0_1px_var(--line)]"
			>
				<ClientOnly fallback={placeholder}>
					<Suspense fallback={placeholder}>
						<RouteMapGL
							stops={p.stops}
							active={act}
							onStopSelect={set}
							height={height}
						/>
					</Suspense>
				</ClientOnly>
			</section>
			<ToggleGroup
				variant="chip"
				aria-label="Paradas del recorrido"
				className="flex-wrap"
				value={[String(act)]}
				onValueChange={(v) => v[0] != null && set(Number(v[0]))}
			>
				{p.stops.map((x, i) => (
					<ToggleGroupItem
						// biome-ignore lint/suspicious/noArrayIndexKey: a round trip names the same place twice
						key={i}
						value={String(i)}
						className="group/stop"
					>
						<span
							aria-hidden
							className="-ml-2 grid size-6 place-items-center rounded-full bg-foreground text-xs font-semibold text-background group-data-pressed/stop:bg-brand group-data-pressed/stop:text-on-brand"
						>
							{i + 1}
						</span>
						<span>{x.name}</span>
						{x.day ? (
							<span className="type-label text-muted-foreground group-data-pressed/stop:text-inherit">
								{x.day}
							</span>
						) : null}
					</ToggleGroupItem>
				))}
			</ToggleGroup>
		</div>
	);
}
