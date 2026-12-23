// The agency's catalog: tours with their departures. Types, how a tour is put together from its
// stored row and departures, and the pure helpers pages derive from the catalog (suggestions,
// regions, related tours). The data comes from D1 (src/server/catalog.ts); src/data/sample.ts seeds it.

import type {
	ComboboxOption,
	Departure,
	ItineraryDay,
	RouteStop,
	Tone,
} from "../components/wayfare/index.ts";
import { normalize } from "../components/wayfare/lib.ts";
import { AGENCY } from "../data/agency.ts";
import { PHOTOS, type StockPhoto } from "../data/photos.ts";

export type TourType =
	| "playa"
	| "vino"
	| "naturaleza"
	| "ciudad"
	| "estancias"
	| "carnaval";

export const TYPES: { value: TourType; label: string }[] = [
	{ value: "playa", label: "Playa" },
	{ value: "vino", label: "Vino y bodegas" },
	{ value: "naturaleza", label: "Naturaleza" },
	{ value: "ciudad", label: "Ciudad" },
	{ value: "estancias", label: "Estancias" },
	{ value: "carnaval", label: "Carnaval" },
];

export const TONES: Tone[] = ["brand", "lagoon", "citron", "sky", "ink"];

/** What the agency writes about a tour (stored as JSON in tours.data). */
export type TourData = {
	title: string;
	place: string;
	region: string;
	/** Extra words the search should find it by ("Carmelo bodegas"). */
	keywords: string;
	/** "34.47° S 57.84° W": the map position. */
	coords: string;
	days: number;
	groupSize: number;
	pace?: string;
	/** "Desde" price per person. */
	price: number;
	// ponytail: typed in by hand until reviews are collected (later step); then computed from them.
	rating: string;
	reviews: number;
	/** Art color behind the photo while it loads. */
	tone: Tone;
	types: TourType[];
	/** Set by the agency. "Garantizada" and "Últimos lugares" come from the departures instead. */
	isNew?: boolean;
};

/** A tour's page content (stored as JSON in tours.content). */
export type TourContent = {
	intro: string;
	stops: RouteStop[];
	itinerary: (ItineraryDay & { stop: number })[];
	included: string[];
	excluded: string[];
	/** `map`: what to search on the map ("Abrir en el mapa"). */
	meeting: { title: string; text: string; map: string };
	reviews: {
		quote: string;
		name: string;
		origin: string;
		date: string;
		rating: number;
	}[];
	childPrice: number;
	/** How many are on the waitlist (counted from the database, never stored here). */
	waitingCount?: number;
};

/** A tour as the site uses it: its data, its departures, and what follows from them. */
export type Tour = TourData & {
	id: string;
	lat: number;
	lng: number;
	departures: Departure[];
	/** Every departure sold out (or none scheduled). */
	soldOut: boolean;
	/** The largest group any open departure still takes. */
	spots: number;
	badge?: "new" | "guaranteed" | "few";
};

export type TourDetail = TourContent & {
	tour: Tour;
	departures: Departure[];
	facts: { icon: "clock" | "users" | "bus" | "globe" | "sun"; text: string }[];
	photos: StockPhoto[];
	faq: { title: string; content: string }[];
	installments: number;
};

export type Catalog = { tours: Tour[] };

/** "34.47° S 57.84° W" → lat/lng, or null when it doesn't read as a southern/western position. */
export function parseCoords(coords: string) {
	const m = coords.match(/^\s*([\d.]+)° S ([\d.]+)° W\s*$/);
	if (!m) return null;
	return { lat: -Number.parseFloat(m[1]), lng: -Number.parseFloat(m[2]) };
}

/** Where a stop can be: what the route map shows (west, south, east, north). */
export const STOP_BOUNDS = [-64, -39, -47, -26] as const;

/** A stop's position as staff write it: "34.47° S 57.84° W", or "-34.47, -57.84" as Google Maps copies it. */
export function parsePosition(text: string) {
	const m = text.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
	const pos = m ? { lat: Number(m[1]), lng: Number(m[2]) } : parseCoords(text);
	if (!pos) return null;
	const [w, s, e, n] = STOP_BOUNDS;
	return pos.lat >= s && pos.lat <= n && pos.lng >= w && pos.lng <= e
		? pos
		: null;
}

/**
 * A tour from its stored row and its departures (sorted by date). Sold out, spots and the
 * guaranteed/few badge follow from the departures, so the admin can't make them disagree.
 */
export function assembleTour(
	id: string,
	data: TourData,
	departures: Departure[],
): Tour {
	const open = departures.filter((d) => d.status !== "soldout");
	const next = open[0];
	return {
		...data,
		id,
		...(parseCoords(data.coords) ?? { lat: -34.9, lng: -56.2 }),
		departures,
		soldOut: open.length === 0,
		spots: Math.max(0, ...open.map((d) => d.spotsLeft ?? data.groupSize)),
		badge: data.isNew
			? "new"
			: next?.status === "guaranteed" || next?.status === "few"
				? next.status
				: undefined,
	};
}

/** Everything the tour page shows: content, plus what follows from the tour and the agency. */
export function tourDetail(tour: Tour, content: TourContent): TourDetail {
	const nights = tour.days - 1;
	return {
		...content,
		tour,
		departures: tour.departures,
		facts: [
			{
				icon: "clock",
				text:
					tour.days === 1
						? "1 día"
						: `${tour.days} días, ${nights} ${nights === 1 ? "noche" : "noches"}`,
			},
			{ icon: "users", text: `Hasta ${tour.groupSize} personas` },
			{ icon: "bus", text: "Traslado en minibús" },
			{ icon: "globe", text: "Guía en español, inglés y portugués" },
			{
				icon: "sun",
				text: tour.pace === "Activo" ? "Ritmo activo" : "Ritmo tranquilo",
			},
		],
		// ponytail: stock photos by tour id until agencies upload their own (R2, later step).
		photos: PHOTOS[tour.id] ?? [],
		faq: AGENCY.faq,
		installments: AGENCY.policy.installments,
	};
}

export function tourText(t: TourData) {
	return normalize(`${t.title} ${t.place} ${t.region} ${t.keywords}`);
}

/** The catalog's regions, in the order its tours first mention them. */
export function regionsOf(tours: Tour[]) {
	return [...new Set(tours.map((t) => t.region))];
}

/** Destination search suggestions: the places tours go (with counts), then the tours themselves. */
export function suggestions(tours: Tour[]): ComboboxOption[] {
	const places = [...new Set(tours.map((t) => t.place))];
	return [
		...places.map((place) => {
			const n = tours.filter((t) =>
				tourText(t).includes(normalize(place)),
			).length;
			return {
				label: place,
				group: "Destinos",
				icon: "pin" as const,
				hint: n === 1 ? "1 tour" : `${n} tours`,
			};
		}),
		...tours.map((t) => ({
			label: t.title,
			group: "Tours",
			icon: "route" as const,
			hint: t.place,
			keywords: t.keywords,
			value: t.id,
		})),
	];
}

/** Tours like `t` (same region or type) with dates open. */
export function related(t: Tour, tours: Tour[], n = 3) {
	return tours
		.filter(
			(x) =>
				x.id !== t.id &&
				!x.soldOut &&
				(x.region === t.region || x.types.some((y) => t.types.includes(y))),
		)
		.slice(0, n);
}

/** Price slider bounds: the catalog's cheapest and dearest tour, rounded. */
export function priceRange(tours: Tour[]) {
	const prices = tours.map((t) => t.price);
	if (!prices.length) return { min: 0, max: 0 };
	return {
		min: Math.floor(Math.min(...prices) / 100) * 100,
		max: Math.ceil(Math.max(...prices) / 500) * 500,
	};
}
