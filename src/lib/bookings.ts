// Bookings and seats: how a departure's seats are counted, the SQL that holds and sends a booking
// without ever overbooking, and the checks on what travellers send. Pure (no D1 import): the server
// runs these statements, and bookings.test.ts runs the same ones on SQLite.

import type { Departure } from "../components/wayfare/booking.tsx";
import type { Errors } from "./tour-input.ts";

export type BookingStatus = "held" | "received" | "confirmed" | "cancelled";

/** Seats left at or under this count show as "Últimos lugares". */
export const FEW_SPOTS = 4;

// A booking holds seats while it's received or confirmed, or held and not yet expired. `now` is the
// ordinal of the current time (ISO) in the statement using it; `except` leaves one booking out.
const booked = (now: string, except = "") => `coalesce((
	SELECT sum(b.adults + b.children) FROM bookings b
	WHERE b.agency_id = d.agency_id AND b.departure_id = d.id${except}
	AND (b.status IN ('received', 'confirmed') OR (b.status = 'held' AND b.hold_until > ${now}))
), 0)`;

/** Departures with the seats they've taken. ?1 agency, ?2 tour ('' = all), ?3 from date ('' = any), ?4 now. */
export const DEPARTURES_SQL = `SELECT d.*, ${booked("?4")} AS booked FROM departures d
	WHERE d.agency_id = ?1 AND (?2 = '' OR d.tour_id = ?2) AND (?3 = '' OR d.date >= ?3)
	ORDER BY d.date, d.id`;

/**
 * Hold seats: inserts the booking only if the tour is published, the date is open and upcoming, the
 * group fits the tour, and the seats are still free, all in one statement. D1 runs writes one at a
 * time, so two people can't both get the last seat. The total is worked out here, from the
 * departure's price and the tour's child price.
 * ?1 agency, ?2 id, ?3 code, ?4 departure, ?5 adults, ?6 children, ?7 hold until, ?8 now, ?9 today.
 */
export const HOLD_SQL = `INSERT INTO bookings
	(agency_id, id, code, tour_id, departure_id, adults, children, total, status, hold_until, created_at, updated_at)
	SELECT ?1, ?2, ?3, d.tour_id, d.id, ?5, ?6,
		d.price * ?5 + coalesce(json_extract(t.content, '$.childPrice'), d.price) * ?6,
		'held', ?7, ?8, ?8
	FROM departures d JOIN tours t ON t.agency_id = d.agency_id AND t.id = d.tour_id
	WHERE d.agency_id = ?1 AND d.id = ?4 AND t.published = 1 AND d.status != 'soldout'
		AND d.date >= ?9 AND ?5 + ?6 <= json_extract(t.data, '$.groupSize')
		AND d.capacity - ${booked("?8")} >= ?5 + ?6`;

/**
 * Send a held booking with the travellers' details. If its hold ran out it still goes through when
 * the seats are free (counting every other booking), in the same single statement.
 * ?1 agency, ?2 id, ?3 contact, ?4 payment, ?5 now, ?6 today.
 */
export const SUBMIT_SQL = `UPDATE bookings SET status = 'received', contact = ?3, payment = ?4,
	hold_until = NULL, updated_at = ?5
	WHERE agency_id = ?1 AND id = ?2 AND status = 'held' AND (hold_until > ?5 OR EXISTS (
		SELECT 1 FROM departures d WHERE d.agency_id = ?1 AND d.id = bookings.departure_id
			AND d.status != 'soldout' AND d.date >= ?6
			AND d.capacity - ${booked("?5", " AND b.id != bookings.id")} >= bookings.adults + bookings.children
	))`;

/** A departure as the site shows it: spots left from its capacity, and its status from them. */
export function departureView(r: {
	id: string;
	date: string;
	end_date: string | null;
	price: number;
	status: string;
	capacity: number;
	booked: number;
}): Departure {
	const spotsLeft = Math.max(0, r.capacity - r.booked);
	const status: Departure["status"] =
		r.status === "soldout" || spotsLeft === 0
			? "soldout"
			: spotsLeft <= FEW_SPOTS
				? "few"
				: r.status === "guaranteed"
					? "guaranteed"
					: "available";
	return {
		id: r.id,
		date: r.date,
		...(r.end_date ? { endDate: r.end_date } : {}),
		price: r.price,
		status,
		spotsLeft,
	};
}

// No 0/O or 1/I: people read these out loud.
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/** "WF-7Q2K": what travellers quote. Unique per agency (the database refuses a repeat; retry). */
export function bookingCode() {
	const bytes = crypto.getRandomValues(new Uint8Array(4));
	return `WF-${[...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("")}`;
}

/** The booking's link id: random and unguessable. */
export const bookingId = () => crypto.randomUUID();

export type HoldInput = {
	departureId: string;
	adults: number;
	children: number;
};

export function checkHold(raw: unknown): HoldInput | null {
	const o = (raw && typeof raw === "object" ? raw : {}) as Record<
		string,
		unknown
	>;
	const adults = Number(o.adults);
	const children = Number(o.children ?? 0);
	const id = typeof o.departureId === "string" ? o.departureId : "";
	const ok =
		/^[a-z0-9-]{1,80}$/.test(id) &&
		Number.isInteger(adults) &&
		adults >= 1 &&
		adults <= 50 &&
		Number.isInteger(children) &&
		children >= 0 &&
		children <= 50;
	return ok ? { departureId: id, adults, children } : null;
}

export const DOC_TYPES = ["ci", "dni", "rg", "pas"] as const;
export const PAY_METHODS = ["card", "mercadopago", "transfer", "cash"] as const;

export type Traveller = { name: string; docType: string; doc: string };
export type Contact = {
	name: string;
	email: string;
	phone: string;
	docType: string;
	doc: string;
	companions: Traveller[];
};
export type Payment = {
	method: (typeof PAY_METHODS)[number];
	installments: number;
};

/** What the checkout sends. `people` is the booking's group, `maxInstallments` the agency's policy. */
export function checkContact(
	raw: unknown,
	people: number,
	maxInstallments: number,
):
	| { ok: true; contact: Contact; payment: Payment }
	| { ok: false; errors: Errors } {
	const errors: Errors = {};
	const o = (raw && typeof raw === "object" ? raw : {}) as Record<
		string,
		unknown
	>;
	const str = (v: unknown, max: number) =>
		typeof v === "string" ? v.trim().slice(0, max) : "";
	const name = str(o.name, 100);
	if (name.length < 2) errors.name = "Escribí tu nombre y apellido.";
	const email = str(o.email, 200);
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
		errors.email = "Revisá el email: debe tener el formato nombre@dominio.com.";
	const docType = DOC_TYPES.includes(o.docType as never)
		? String(o.docType)
		: "ci";
	const companions = (Array.isArray(o.companions) ? o.companions : [])
		.slice(0, Math.max(0, people - 1))
		.map((c) => {
			const x = (c && typeof c === "object" ? c : {}) as Record<
				string,
				unknown
			>;
			return {
				name: str(x.name, 100),
				docType: DOC_TYPES.includes(x.docType as never)
					? String(x.docType)
					: "ci",
				doc: str(x.doc, 30),
			};
		});
	const method = PAY_METHODS.includes(o.method as never)
		? (o.method as Payment["method"])
		: "card";
	const n = Number(o.installments ?? 1);
	const installments =
		method === "card" && Number.isInteger(n) && n >= 1 && n <= maxInstallments
			? n
			: 1;
	if (o.terms !== true)
		errors.terms = "Necesitamos que aceptes las condiciones para reservar.";
	if (Object.keys(errors).length) return { ok: false, errors };
	return {
		ok: true,
		contact: {
			name,
			email,
			phone: str(o.phone, 30),
			docType,
			doc: str(o.doc, 30),
			companions,
		},
		payment: { method, installments },
	};
}
