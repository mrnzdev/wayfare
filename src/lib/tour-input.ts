// Checking what the admin sends before it reaches the database: every field typed, in range and
// within the allowed values, with messages for the form. Pure, so the same rules can run in the
// browser later and are tested on their own.

import type { Departure } from "../components/wayfare/booking.tsx";
import {
	parseCoords,
	TONES,
	type TourContent,
	type TourData,
	type TourType,
	TYPES,
} from "./catalog.ts";

export type Errors = Record<string, string>;
export type Checked<T> = { ok: true; value: T } | { ok: false; errors: Errors };

/** The editable part of a tour's page content (stops, itinerary and reviews keep what they had). */
export type ContentInput = Pick<
	TourContent,
	"intro" | "included" | "excluded" | "meeting" | "childPrice"
>;
export type TourInput = {
	slug: string;
	published: boolean;
	data: TourData;
	content: ContentInput;
};

export const PACES = ["Tranquilo", "Activo"];
export const STATUSES = ["available", "few", "guaranteed", "soldout"] as const;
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

	const value: TourInput = {
		slug,
		published: o.published === true,
		data: {
			title: text("title", 3, 100, "Nombre"),
			place: text("place", 2, 60, "Lugar"),
			region: text("region", 2, 40, "Región"),
			keywords: text("keywords", 0, 200, "Palabras clave"),
			coords,
			days: int("days", 1, 30, "Días"),
			groupSize: int("groupSize", 1, 100, "Grupo máximo"),
			...(pace ? { pace } : {}),
			price: int("price", 1, 100_000, "Precio desde"),
			rating,
			reviews: int("reviews", 0, 1_000_000, "Opiniones"),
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
			childPrice: int("childPrice", 0, 100_000, "Precio menores"),
		},
	};
	return Object.keys(errors).length
		? { ok: false, errors }
		: { ok: true, value };
}

export type DepartureInput = Required<
	Pick<Departure, "date" | "price" | "status">
> & {
	id?: string;
	tourId: string;
	endDate?: string;
	spotsLeft?: number;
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
	const hasSpots =
		o.spotsLeft !== undefined && o.spotsLeft !== null && o.spotsLeft !== "";
	const spots = hasSpots ? int("spotsLeft", 0, 100, "Lugares") : undefined;
	if (status === "few" && !hasSpots)
		errors.spotsLeft = "Con «Últimos lugares», decí cuántos quedan.";
	const id = typeof o.id === "string" && o.id ? o.id : undefined;
	if (id && !/^[a-z0-9-]{1,80}$/.test(id)) errors.id = "Salida desconocida.";
	const tourId = typeof o.tourId === "string" ? o.tourId : "";
	if (!SLUG.test(tourId)) errors.tourId = "Tour desconocido.";
	const value: DepartureInput = {
		...(id ? { id } : {}),
		tourId,
		date: start,
		...(end ? { endDate: end } : {}),
		price: int("price", 1, 100_000, "Precio"),
		status,
		...(spots === undefined ? {} : { spotsLeft: spots }),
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
