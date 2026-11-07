// Salidas search: the filters, their URL form, and the matching rules. Pure functions, no React.

import type { Departure } from "../components/wayfare/booking.tsx";
import { hasRoom, normalize } from "../components/wayfare/lib.ts";
import type { WhenInfo } from "../components/wayfare/search.tsx";
import type { Bounds } from "../components/wayfare/TourMap.tsx";
import { departuresOf, TOURS, type Tour, tourText } from "../data/tours.ts";

export type Sort = "relevance" | "date" | "price-asc" | "price-desc" | "rating";
export type Duration = "" | "1" | "2-3" | "4+";

export type Filters = {
	q: string;
	month: string;
	/** Exact dates (YYYY-MM-DD): the whole trip must fit between them. Replaces `month`. */
	from: string;
	to: string;
	who: number;
	types: string[];
	dur: Duration;
	regions: string[];
	price: number;
	avail: boolean;
	guaranteed: boolean;
	sort: Sort;
	view: "lista" | "mapa";
	area: Bounds | null;
};

// URL shape (Spanish keys, defaults omitted) so links are short and shareable: /salidas?tipo=playa&vista=mapa
export type SalidasSearch = {
	q?: string;
	mes?: string;
	desde?: string;
	hasta?: string;
	personas?: number;
	tipo?: string;
	duracion?: Exclude<Duration, "">;
	region?: string;
	precio?: number;
	agotadas?: boolean;
	garantizada?: boolean;
	orden?: Exclude<Sort, "relevance">;
	vista?: "mapa";
	zona?: string;
};

export const MIN_PRICE =
	Math.floor(Math.min(...TOURS.map((t) => t.price)) / 10) * 10;
export const MAX_PRICE =
	Math.ceil(Math.max(...TOURS.map((t) => t.price)) / 50) * 50;

const SORTS = ["date", "price-asc", "price-desc", "rating"] as const;
const DURATIONS = ["1", "2-3", "4+"] as const;

// A real calendar day, or "" (rejects 2027-02-30).
function isoDay(v: string) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return "";
	const d = new Date(`${v}T00:00:00Z`);
	return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) ? v : "";
}

const str = (v: unknown) =>
	typeof v === "string" || typeof v === "number" ? String(v).trim() : "";
const num = (v: unknown) =>
	Number.isFinite(Number(v)) && str(v) !== "" ? Number(v) : undefined;

// Accepts whatever is in the URL and keeps only valid values, so a bad link never breaks the page.
export function validateSalidasSearch(
	raw: Record<string, unknown>,
): SalidasSearch {
	const out: SalidasSearch = {};
	if (str(raw.q)) out.q = str(raw.q);
	const desde = isoDay(str(raw.desde));
	if (desde) {
		// A single day (or a "hasta" before "desde") means trips on that one day.
		const hasta = isoDay(str(raw.hasta));
		out.desde = desde;
		out.hasta = hasta && hasta >= desde ? hasta : desde;
	} else if (/^\d{4}-\d{2}$/.test(str(raw.mes))) out.mes = str(raw.mes);
	const who = num(raw.personas);
	if (who && who >= 1 && who <= 10 && who !== 2) out.personas = Math.round(who);
	if (str(raw.tipo)) out.tipo = str(raw.tipo);
	if ((DURATIONS as readonly string[]).includes(str(raw.duracion)))
		out.duracion = str(raw.duracion) as SalidasSearch["duracion"];
	if (str(raw.region)) out.region = str(raw.region);
	const price = num(raw.precio);
	if (price && price >= MIN_PRICE && price < MAX_PRICE) out.precio = price;
	if (
		raw.agotadas === true ||
		raw.agotadas === "true" ||
		raw.agotadas === 1 ||
		raw.agotadas === "1"
	)
		out.agotadas = true;
	if (
		raw.garantizada === true ||
		raw.garantizada === "true" ||
		raw.garantizada === 1 ||
		raw.garantizada === "1"
	)
		out.garantizada = true;
	if ((SORTS as readonly string[]).includes(str(raw.orden)))
		out.orden = str(raw.orden) as SalidasSearch["orden"];
	if (raw.vista === "mapa") out.vista = "mapa";
	if (/^-?[\d.]+(,-?[\d.]+){3}$/.test(str(raw.zona))) out.zona = str(raw.zona);
	return out;
}

export function toFilters(s: SalidasSearch): Filters {
	const z = s.zona?.split(",").map(Number);
	return {
		q: s.q || "",
		month: s.mes || "",
		from: s.desde || "",
		to: s.hasta || "",
		who: s.personas || 2,
		types: s.tipo ? s.tipo.split(",") : [],
		dur: s.duracion || "",
		regions: s.region ? s.region.split(",") : [],
		price: s.precio || MAX_PRICE,
		avail: !s.agotadas,
		guaranteed: !!s.garantizada,
		sort: s.orden || "relevance",
		view: s.vista || "lista",
		area: z ? { w: z[0], s: z[1], e: z[2], n: z[3] } : null,
	};
}

export function toSearch(f: Filters): SalidasSearch {
	return validateSalidasSearch({
		q: f.q,
		mes: f.month,
		desde: f.from,
		hasta: f.to,
		personas: f.who,
		tipo: f.types.join(","),
		duracion: f.dur,
		region: f.regions.join(","),
		precio: f.price,
		agotadas: !f.avail,
		garantizada: f.guaranteed,
		orden: f.sort,
		vista: f.view,
		zona: f.area
			? [f.area.w, f.area.s, f.area.e, f.area.n]
					.map((n) => n.toFixed(2))
					.join(",")
			: "",
	});
}

export const durOk = (t: Tour, d: Duration) =>
	d === "1"
		? t.days === 1
		: d === "2-3"
			? t.days >= 2 && t.days <= 3
			: d === "4+"
				? t.days >= 4
				: true;

type Facet =
	| "q"
	| "month"
	| "types"
	| "dur"
	| "regions"
	| "price"
	| "avail"
	| "guaranteed"
	| "area";

export type When = Partial<Pick<Filters, "month" | "from" | "to">>;

/** Does a departure fall in the chosen dates? Exact dates need the whole trip inside them. */
export function inWhen(d: Departure, w: When) {
	if (w.from)
		return d.date >= w.from && (d.endDate || d.date) <= (w.to || w.from);
	return !w.month || d.date.startsWith(w.month);
}

// Does a tour pass every filter? `skip` ignores one filter, which is how facet counts are computed.
export function matches(t: Tour, f: Filters, skip?: Facet) {
	if (skip !== "q" && f.q && !tourText(t).includes(normalize(f.q)))
		return false;
	if (
		skip !== "month" &&
		(f.month || f.from) &&
		!departuresOf(t).some((d) => inWhen(d, f))
	)
		return false;
	if (
		skip !== "types" &&
		f.types.length &&
		!t.types.some((x) => f.types.includes(x))
	)
		return false;
	if (skip !== "dur" && f.dur && !durOk(t, f.dur)) return false;
	if (skip !== "regions" && f.regions.length && !f.regions.includes(t.region))
		return false;
	if (skip !== "price" && t.price > f.price) return false;
	if (skip !== "avail" && f.avail && (t.soldOut || t.spots < f.who))
		return false;
	if (skip !== "guaranteed" && f.guaranteed && t.badge !== "guaranteed")
		return false;
	if (
		skip !== "area" &&
		f.area &&
		(t.lng < f.area.w ||
			t.lng > f.area.e ||
			t.lat < f.area.s ||
			t.lat > f.area.n)
	)
		return false;
	return true;
}

/**
 * The departure a card should show: the first one in the chosen dates (or from today) that still has
 * room for the group; if none has room, the first one, so the card can say why it is full.
 */
export function nextDeparture(
	t: Tour,
	f: When & { who: number },
): Departure | undefined {
	const deps = departuresOf(t).filter((d) => inWhen(d, f));
	return deps.find((d) => hasRoom(d, f.who)) ?? deps[0];
}

const BY: Record<Sort, (a: Tour, b: Tour, f: Filters) => number> = {
	date: (a, b, f) =>
		(nextDeparture(a, f)?.date || "9999").localeCompare(
			nextDeparture(b, f)?.date || "9999",
		),
	"price-asc": (a, b) => a.price - b.price,
	"price-desc": (a, b) => b.price - a.price,
	rating: (a, b) =>
		Number(b.rating) - Number(a.rating) || b.reviews - a.reviews,
	relevance: () => 0,
};

// Sold-out tours always go last: still findable, never in the way.
export function results(f: Filters, tours: Tour[] = TOURS) {
	return tours
		.filter((t) => matches(t, f))
		.sort(
			(a, b) =>
				Number(!!a.soldOut) - Number(!!b.soldOut) || BY[f.sort](a, b, f),
		);
}

// How many results a facet option would give, keeping every other filter.
export function facetCount(
	f: Filters,
	skip: Facet,
	test: (t: Tour) => boolean,
	tours: Tour[] = TOURS,
) {
	return tours.filter((t) => matches(t, f, skip) && test(t)).length;
}

/** For the "Cuándo" picker: how many tours a choice of dates would give, keeping every other filter. */
export function whenCount(f: Filters, w: When, tours: Tour[] = TOURS) {
	const g = { ...f, month: "", from: "", to: "", ...w };
	return tours.filter((t) => matches(t, g)).length;
}

/** Start dates with a departure that has room for the group, among tours that pass the other filters. */
export function departureDays(f: Filters, tours: Tour[] = TOURS) {
	const days = new Set<string>();
	for (const t of tours)
		if (matches(t, f, "month"))
			for (const d of departuresOf(t)) if (hasRoom(d, f.who)) days.add(d.date);
	return [...days].sort();
}

/** Everything the "Cuándo" picker shows for the current filters. */
export function whenInfo(f: Filters): WhenInfo {
	return {
		count: (w) => whenCount(f, w),
		days: departureDays(f),
	};
}
