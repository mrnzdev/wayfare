// Checking what the admin sends before it reaches the database: every field typed, in range and
// within the allowed values, with messages for the form. Pure, so the same rules can run in the
// browser later and are tested on their own.

import type { Departure } from "../components/wayfare/booking.tsx";
import {
	parseCoords,
	parsePosition,
	TONES,
	type TourContent,
	type TourData,
	type TourType,
	TYPES,
} from "./catalog.ts";

export type Errors = Record<string, string>;
export type Checked<T> = { ok: true; value: T } | { ok: false; errors: Errors };

export type TourInput = {
	slug: string;
	published: boolean;
	data: TourData;
	content: Omit<TourContent, "waitingCount">;
};

export const PACES = ["Tranquilo", "Activo"];
// What staff set on a departure. "Últimos lugares" and "Agotada" also follow from the seats left.
export const STATUSES = ["available", "guaranteed", "soldout"] as const;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Small readers: each returns the clean value or records an error under its field name.
// `prefix` names nested fields ("meeting.title") so they don't collide with top-level ones.
function reader(raw: unknown, errors: Errors, prefix = "") {
	const o = (raw && typeof raw === "object" ? raw : {}) as Record<
		string,
		unknown
	>;
	const text = (k: string, min: number, max: number, label: string) => {
		const v = typeof o[k] === "string" ? (o[k] as string).trim() : "";
		if (v.length < min)
			errors[prefix + k] =
				min > 1
					? `${label}: al menos ${min} caracteres.`
					: "Completá este dato.";
		else if (v.length > max)
			errors[prefix + k] = `${label}: hasta ${max} caracteres.`;
		return v;
	};
	const int = (k: string, min: number, max: number, label: string) => {
		const v = Number(o[k]);
		if (!Number.isInteger(v) || v < min || v > max)
			errors[prefix + k] = `${label}: un número entero entre ${min} y ${max}.`;
		return v;
	};
	const lines = (k: string, label: string) => {
		const v = Array.isArray(o[k])
			? (o[k] as unknown[]).map((x) => String(x).trim()).filter(Boolean)
			: [];
		if (v.length > 20) errors[prefix + k] = `${label}: hasta 20 líneas.`;
		else if (v.some((x) => x.length > 120))
			errors[prefix + k] = `${label}: cada línea hasta 120 caracteres.`;
		return v;
	};
	const date = (k: string, label: string, optional = false) => {
		const v = typeof o[k] === "string" ? (o[k] as string) : "";
		if (!v && optional) return undefined;
		const d = new Date(`${v}T00:00:00Z`);
		if (
			!ISO.test(v) ||
			Number.isNaN(d.getTime()) ||
			!d.toISOString().startsWith(v)
		)
			errors[prefix + k] = `${label}: una fecha válida.`;
		return v;
	};
	return { o, text, int, lines, date };
}

/** The route's stops ("stops.0.name" names a field of the first one). Positions come as text. */
function checkStops(raw: unknown, errors: Errors): TourContent["stops"] {
	const list = Array.isArray(raw) ? raw : [];
	if (list.length > 20) errors.stops = "Recorrido: hasta 20 paradas.";
	return list.slice(0, 20).map((x, i) => {
		const at = `stops.${i}.`;
		const r = reader(x, errors, at);
		const pos = parsePosition(String(r.o.position ?? ""));
		if (!pos)
			errors[`${at}position`] =
				"Ubicala en el mapa, o pegá sus coordenadas (ej. -34.47, -57.84).";
		const day = r.text("day", 0, 30, "Cuándo");
		return {
			name: r.text("name", 2, 60, "Parada"),
			...(pos ?? { lat: 0, lng: 0 }),
			...(day ? { day } : {}),
		};
	});
}

/** The day by day. Each day happens at one of the stops (`stop`: its position in the list). */
function checkItinerary(
	raw: unknown,
	stops: TourContent["stops"],
	errors: Errors,
): TourContent["itinerary"] {
	const list = Array.isArray(raw) ? raw : [];
	if (list.length > 30) errors.itinerary = "Itinerario: hasta 30 días.";
	return list.slice(0, 30).map((x, i) => {
		const at = `itinerary.${i}.`;
		const r = reader(x, errors, at);
		const stop = Number(r.o.stop);
		if (!Number.isInteger(stop) || !stops[stop])
			errors[`${at}stop`] = "Elegí una parada.";
		const stay = r.text("stay", 0, 100, "Alojamiento");
		return {
			stop,
			// What the page shows as the day's place; the stop's name unless they write another.
			place: r.text("place", 0, 80, "Lugar") || (stops[stop]?.name ?? ""),
			title: r.text("title", 3, 100, "Título"),
			text: r.text("text", 0, 600, "Descripción"),
			...(stay ? { stay } : {}),
		};
	});
}

/** The reviews the page shows ("quotes": the form's "reviews" is how many the tour has in all). */
function checkQuotes(raw: unknown, errors: Errors): TourContent["reviews"] {
	const list = Array.isArray(raw) ? raw : [];
	if (list.length > 12) errors.quotes = "Opiniones: hasta 12.";
	return list.slice(0, 12).map((x, i) => {
		const r = reader(x, errors, `quotes.${i}.`);
		return {
			quote: r.text("quote", 10, 500, "Opinión"),
			name: r.text("name", 2, 60, "Nombre"),
			origin: r.text("origin", 0, 60, "De dónde es"),
			date: r.text("date", 0, 30, "Cuándo viajó"),
			rating: r.int("rating", 1, 5, "Puntaje"),
		};
	});
}

export function checkTour(raw: unknown): Checked<TourInput> {
	const errors: Errors = {};
	const { o, text, int, lines } = reader(raw, errors);
	const slug = text("slug", 1, 60, "Dirección");
	if (slug && !SLUG.test(slug))
		errors.slug =
			"Dirección: minúsculas, números y guiones (ej. colonia-y-carmelo).";
	const coords = text("coords", 1, 40, "Coordenadas");
	if (coords && !parseCoords(coords))
		errors.coords = 'Coordenadas: como "34.47° S 57.84° W".';
	const pace = typeof o.pace === "string" ? o.pace : "";
	if (pace && !PACES.includes(pace)) errors.pace = "Ritmo: Tranquilo o Activo.";
	const tone = o.tone as TourData["tone"];
	if (!TONES.includes(tone)) errors.tone = "Elegí un color.";
	const types = (Array.isArray(o.types) ? o.types : []) as TourType[];
	if (!types.length || types.some((t) => !TYPES.some((x) => x.value === t)))
		errors.types = "Elegí al menos un tipo de experiencia.";
	const rating = String(o.rating ?? "").replace(",", ".");
	if (!/^(?:[0-4](?:\.\d)?|5(?:\.0)?)$/.test(rating))
		errors.rating = "Puntuación: de 0 a 5, con un decimal (ej. 4.8).";
	const meeting = (
		o.meeting && typeof o.meeting === "object" ? o.meeting : {}
	) as Record<string, unknown>;
	const m = reader(meeting, errors, "meeting.");

	const place = text("place", 2, 60, "Lugar");
	const sent = checkStops(o.stops, errors);
	// The map needs somewhere to be: with no stops (a new tour), the tour's own place is the only one.
	const pos = parseCoords(coords);
	const stops =
		sent.length || !pos ? sent : [{ name: place, ...pos, day: "Destino" }];

	const quotes = checkQuotes(o.quotes, errors);
	const reviews = int("reviews", 0, 1_000_000, "Opiniones");
	// The page says "destacamos 2 de las 128": the total can't be less than what it shows.
	if (reviews < quotes.length)
		errors.reviews = `Opiniones: al menos ${quotes.length}, las que se muestran.`;

	const value: TourInput = {
		slug,
		published: o.published === true,
		data: {
			title: text("title", 3, 100, "Nombre"),
			place,
			region: text("region", 2, 40, "Región"),
			keywords: text("keywords", 0, 200, "Palabras clave"),
			coords,
			days: int("days", 1, 30, "Días"),
			groupSize: int("groupSize", 1, 100, "Grupo máximo"),
			...(pace ? { pace } : {}),
			price: int("price", 1, 2_000_000, "Precio desde"),
			rating,
			reviews,
			tone,
			types,
			...(o.isNew === true ? { isNew: true } : {}),
		},
		content: {
			intro: text("intro", 10, 1000, "Introducción"),
			included: lines("included", "Qué incluye"),
			excluded: lines("excluded", "Qué no incluye"),
			meeting: {
				title: m.text("title", 2, 100, "Punto de encuentro"),
				text: m.text("text", 0, 300, "Detalle del encuentro"),
				map: m.text("map", 2, 120, "Búsqueda en el mapa"),
			},
			childPrice: int("childPrice", 0, 2_000_000, "Precio menores"),
			stops,
			itinerary: checkItinerary(o.itinerary, stops, errors),
			reviews: quotes,
		},
	};
	return Object.keys(errors).length
		? { ok: false, errors }
		: { ok: true, value };
}

export type DepartureInput = Pick<Departure, "date" | "price"> & {
	id?: string;
	tourId: string;
	endDate?: string;
	status: (typeof STATUSES)[number];
	/** Seats the departure sells. */
	capacity: number;
};

export function checkDeparture(raw: unknown): Checked<DepartureInput> {
	const errors: Errors = {};
	const { o, int, date } = reader(raw, errors);
	const start = date("date", "Salida") ?? "";
	const end = date("endDate", "Regreso", true);
	if (end && start && end < start)
		errors.endDate = "Regreso: no antes de la salida.";
	const status = o.status as DepartureInput["status"];
	if (!STATUSES.includes(status as (typeof STATUSES)[number]))
		errors.status = "Elegí un estado.";
	const id = typeof o.id === "string" && o.id ? o.id : undefined;
	if (id && !/^[a-z0-9-]{1,80}$/.test(id)) errors.id = "Salida desconocida.";
	const tourId = typeof o.tourId === "string" ? o.tourId : "";
	if (!SLUG.test(tourId)) errors.tourId = "Tour desconocido.";
	const value: DepartureInput = {
		...(id ? { id } : {}),
		tourId,
		date: start,
		...(end ? { endDate: end } : {}),
		price: int("price", 1, 2_000_000, "Precio"),
		status,
		capacity: int("capacity", 1, 500, "Lugares"),
	};
	return Object.keys(errors).length
		? { ok: false, errors }
		: { ok: true, value };
}

/** Weekly departures from `from` to `until` (inclusive): the dates, at most 60. */
export function weeklyDates(from: string, until: string) {
	const out: string[] = [];
	const d = new Date(`${from}T00:00:00Z`);
	const end = new Date(`${until}T00:00:00Z`);
	while (d <= end && out.length < 60) {
		out.push(d.toISOString().slice(0, 10));
		d.setUTCDate(d.getUTCDate() + 7);
	}
	return out;
}

/** The return date of a `days`-long trip leaving on `date`. */
export function returnDate(date: string, days: number) {
	const d = new Date(`${date}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + days - 1);
	return d.toISOString().slice(0, 10);
}
