// The traveller's side of a booking: hold seats, send the details, see the result. Addressed by the
// booking's random id (never by its short code), and every rule about seats lives in the SQL
// (lib/bookings.ts).
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import type { Departure } from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import { isSameOrigin } from "#/lib/access";
import {
	type BookingStatus,
	booked,
	bookingCode,
	bookingId,
	type Contact,
	checkContact,
	checkHold,
	checkLookup,
	checkWaitlist,
	departureView,
	HOLD_SQL,
	type Payment,
	SUBMIT_SQL,
	WAITLIST_SQL,
} from "#/lib/bookings";
import {
	type TourContent,
	type TourData,
	type TourDetail,
	tourDetail,
} from "#/lib/catalog";
import type { Errors } from "#/lib/tour-input";
import { db, loadTours, today } from "./catalog";
import { emailBooking } from "./email";
import { paymentLink } from "./payments";
import { requireHuman } from "./turnstile";

/** An approved payment on a booking still waiting (?1 agency, ?2 booking). */
const PAID_WITHOUT_SEATS = `SELECT 1 FROM bookings b WHERE b.agency_id = ?1 AND b.id = ?2
	AND b.status IN ('held', 'received') AND EXISTS (SELECT 1 FROM payments p
	WHERE p.agency_id = b.agency_id AND p.booking_id = b.id AND p.status = 'approved')`;

/** Holding and sending come from the site's own pages (not scripted from other sites). */
const fromSite = createServerOnlyFn(async () => {
	const { getRequest } = await import("@tanstack/react-start/server");
	if (!isSameOrigin(getRequest()))
		throw new Error("Pedido rechazado: no salió del sitio.");
});

export type Booking = {
	id: string;
	code: string;
	status: BookingStatus;
	departureId: string;
	adults: number;
	children: number;
	total: number;
	/** While held or waiting for payment: when the seats go back (ISO). */
	holdUntil: string | null;
	contact: Contact | null;
	/** How it was paid (once paid). */
	payment: Payment | null;
	/** A cash coupon (Abitab, Redpagos) waiting to be paid, with its deadline. */
	coupon: { expires: string } | null;
	/** Paid (approved by Mercado Pago) but not confirmed: the seats were gone. The agency follows up. */
	paidWithoutSeats: boolean;
};

export type BookingView = {
	booking: Booking;
	detail: TourDetail;
	departure: Departure;
};

/** A booking with its tour and departure, whatever their state now (it may be past or unpublished). */
export const loadBooking = createServerOnlyFn(
	async (id: string): Promise<BookingView | null> => {
		const DB = await db();
		const r = await DB.prepare(
			"SELECT * FROM bookings WHERE agency_id = ? AND id = ?",
		)
			.bind(AGENCY.id, id)
			.first<Record<string, unknown>>();
		if (!r) return null;
		const [found] = await loadTours({
			published: false,
			upcoming: false,
			id: String(r.tour_id),
		});
		const dep = found?.departures.find((d) => d.id === r.departure_id);
		if (!found || !dep) return null;
		const coupon = await DB.prepare(
			`SELECT expires FROM payments WHERE agency_id = ? AND booking_id = ?
			 AND status IN ('pending', 'in_process') AND expires IS NOT NULL
			 ORDER BY updated_at DESC LIMIT 1`,
		)
			.bind(AGENCY.id, id)
			.first<{ expires: string }>();
		const paid = await DB.prepare(PAID_WITHOUT_SEATS)
			.bind(AGENCY.id, id)
			.first();
		return {
			booking: {
				id: String(r.id),
				code: String(r.code),
				status: r.status as BookingStatus,
				departureId: String(r.departure_id),
				adults: Number(r.adults),
				children: Number(r.children),
				total: Number(r.total),
				holdUntil: r.hold_until ? String(r.hold_until) : null,
				contact: r.contact ? (JSON.parse(String(r.contact)) as Contact) : null,
				payment: r.payment ? (JSON.parse(String(r.payment)) as Payment) : null,
				coupon: coupon ? { expires: coupon.expires } : null,
				paidWithoutSeats: !!paid,
			},
			detail: tourDetail(
				found.tour,
				JSON.parse(found.row.content) as TourContent,
			),
			departure: departureView(dep),
		};
	},
);

export type HoldResult =
	| { ok: true; id: string }
	| { ok: false; reason: "gone" | "group" | "full"; spotsLeft?: number };

/**
 * Hold seats for a group on a departure, for the agency's hold time. Refused (with why) when the
 * date isn't open, the group is bigger than the tour takes, or the seats are gone.
 */
export const holdSeats = createServerFn({ method: "POST" })
	.validator((raw: unknown) => {
		const input = checkHold(raw);
		if (!input) throw new Error("Pedido inválido.");
		return input;
	})
	.handler(async ({ data }): Promise<HoldResult> => {
		await fromSite();
		// ponytail: anyone can hold seats for 30 minutes; add Turnstile here if bots start sitting on them.
		const DB = await db();
		const now = new Date();
		const until = new Date(now.getTime() + AGENCY.policy.holdMinutes * 60_000);
		const id = bookingId();
		// The short code must be unique per agency: on the rare repeat, try another.
		for (let attempt = 0; attempt < 5; attempt++) {
			try {
				const r = await DB.prepare(HOLD_SQL)
					.bind(
						AGENCY.id,
						id,
						bookingCode(),
						data.departureId,
						data.adults,
						data.children,
						until.toISOString(),
						now.toISOString(),
						today(),
					)
					.run();
				if (r.meta.changes === 1) return { ok: true, id };
				break;
			} catch (e) {
				if (!String(e).includes("UNIQUE")) throw e;
			}
		}
		// Not held: say why, so the page can offer the right way out.
		const row = await DB.prepare(
			`SELECT d.status, d.date, d.capacity, t.published, json_extract(t.data, '$.groupSize') AS group_size,
			 ${booked("?3")} AS booked
			 FROM departures d JOIN tours t ON t.agency_id = d.agency_id AND t.id = d.tour_id
			 WHERE d.agency_id = ?1 AND d.id = ?2`,
		)
			.bind(AGENCY.id, data.departureId, now.toISOString())
			.first<{
				status: string;
				date: string;
				capacity: number;
				published: number;
				group_size: number;
				booked: number;
			}>();
		if (!row?.published || row.status === "soldout" || row.date < today())
			return { ok: false, reason: "gone" };
		if (data.adults + data.children > row.group_size)
			return { ok: false, reason: "group" };
		return {
			ok: false,
			reason: "full",
			spotsLeft: Math.max(0, row.capacity - row.booked),
		};
	});

const idOf = (raw: unknown) => {
	const id = String(raw ?? "");
	if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error("Reserva desconocida.");
	return id;
};

/** A booking by its private id, for checkout and confirmation (null if there's none). */
export const getBooking = createServerFn()
	.validator((raw: unknown) => String(raw ?? "").slice(0, 36))
	.handler(async ({ data: id }) =>
		/^[0-9a-f-]{36}$/.test(id) ? loadBooking(id) : null,
	);

export type PayResult =
	| { ok: true; payUrl: string }
	| { ok: false; errors: Errors }
	| { ok: false; reason: "expired" | "gone" };

// A fresh window to pay in: the agency's hold time from now.
const payUntil = () =>
	new Date(Date.now() + AGENCY.policy.holdMinutes * 60_000).toISOString();

/**
 * Wait for payment (sending the details, or with `contact` null trying again) and get where to pay.
 * Refused when its time ran out and the seats went to someone else.
 */
const toPayment = createServerOnlyFn(
	async (id: string, contact: Contact | null): Promise<PayResult> => {
		const until = payUntil();
		const DB = await db();
		const r = await DB.prepare(SUBMIT_SQL)
			.bind(
				AGENCY.id,
				id,
				contact ? JSON.stringify(contact) : null,
				until,
				new Date().toISOString(),
				today(),
			)
			.run();
		if (r.meta.changes !== 1) return { ok: false, reason: "expired" };
		const view = await loadBooking(id);
		if (!view) return { ok: false, reason: "gone" };
		// Just sent (not a retry): the traveller gets the code and a link back, the agency a note.
		if (contact) await emailBooking(id, "received");
		return { ok: true, payUrl: await paymentLink(view, until) };
	},
);

/** Send a held booking with the travellers' details; then they pay. */
export const submitBooking = createServerFn({ method: "POST" })
	.validator((raw: unknown) => {
		const o = (raw ?? {}) as { id?: unknown; form?: unknown; token?: unknown };
		return { id: idOf(o.id), form: o.form, token: o.token };
	})
	.handler(async ({ data }): Promise<PayResult> => {
		await fromSite();
		// Sending emails the address typed in: people only, not scripts.
		await requireHuman(data.token, "checkout");
		const view = await loadBooking(data.id);
		if (!view) return { ok: false, reason: "gone" };
		const { booking } = view;
		// Paid after its seats were taken: never a second payment.
		if (booking.paidWithoutSeats) return { ok: false, reason: "gone" };
		// Sent already (double click, back button): carry on to paying.
		if (booking.status === "received") return toPayment(data.id, null);
		if (booking.status !== "held") return { ok: false, reason: "gone" };
		const checked = checkContact(data.form, booking.adults + booking.children);
		if (!checked.ok) return checked;
		return toPayment(data.id, checked.contact);
	});

/** Pay a booking that's waiting for payment (from its page: the first try failed, or time ran out). */
export const startPayment = createServerFn({ method: "POST" })
	.validator((raw: unknown) => idOf((raw as { id?: unknown })?.id))
	.handler(async ({ data: id }): Promise<PayResult> => {
		await fromSite();
		const view = await loadBooking(id);
		if (view?.booking.status !== "received" || view.booking.paidWithoutSeats)
			return { ok: false, reason: "gone" };
		return toPayment(id, null);
	});

/** A booking as "Mis viajes" lists it. */
export type Trip = {
	id: string;
	code: string;
	status: Exclude<BookingStatus, "held">;
	tourId: string;
	title: string;
	place: string;
	tone: TourData["tone"];
	date: string;
	endDate: string | null;
	adults: number;
	children: number;
	total: number;
	holdUntil: string | null;
	/** A cash coupon's deadline, while it's waiting to be paid. */
	couponExpires: string | null;
	/** The first name it was booked under. */
	name: string | null;
	/** Paid after its seats were taken: the agency follows up (no paying again). */
	paidWithoutSeats: boolean;
};

const isId = (x: unknown): x is string =>
	typeof x === "string" && /^[0-9a-f-]{36}$/.test(x);

/**
 * The bookings this device remembers (their private ids, kept in localStorage), newest date first.
 * Unknown ids and ones still being filled in are left out.
 */
export const myTrips = createServerFn({ method: "POST" })
	.validator((raw: unknown) =>
		(Array.isArray(raw) ? raw : []).filter(isId).slice(0, 50),
	)
	.handler(async ({ data: ids }): Promise<Trip[]> => {
		if (!ids.length) return [];
		const DB = await db();
		const { results } = await DB.prepare(
			`SELECT b.id, b.code, b.status, b.tour_id, b.adults, b.children, b.total, b.hold_until,
			 json_extract(b.contact, '$.name') AS name, d.date, d.end_date,
			 json_extract(t.data, '$.title') AS title, json_extract(t.data, '$.place') AS place,
			 json_extract(t.data, '$.tone') AS tone,
			 (SELECT p.expires FROM payments p WHERE p.agency_id = b.agency_id AND p.booking_id = b.id
			   AND p.status IN ('pending', 'in_process') AND p.expires IS NOT NULL
			   ORDER BY p.updated_at DESC LIMIT 1) AS coupon,
			 b.status = 'received' AND EXISTS (SELECT 1 FROM payments p WHERE p.agency_id = b.agency_id
			   AND p.booking_id = b.id AND p.status = 'approved') AS paid_without_seats
			 FROM bookings b
			 JOIN departures d ON d.agency_id = b.agency_id AND d.id = b.departure_id
			 JOIN tours t ON t.agency_id = b.agency_id AND t.id = b.tour_id
			 WHERE b.agency_id = ? AND b.status != 'held'
			 AND b.id IN (SELECT value FROM json_each(?))
			 ORDER BY d.date DESC`,
		)
			.bind(AGENCY.id, JSON.stringify(ids))
			.all<Record<string, unknown>>();
		return results.map((r) => ({
			id: String(r.id),
			code: String(r.code),
			status: r.status as Trip["status"],
			tourId: String(r.tour_id),
			title: String(r.title),
			place: String(r.place ?? ""),
			tone: r.tone as Trip["tone"],
			date: String(r.date),
			endDate: r.end_date ? String(r.end_date) : null,
			adults: Number(r.adults),
			children: Number(r.children),
			total: Number(r.total),
			holdUntil: r.hold_until ? String(r.hold_until) : null,
			couponExpires: r.coupon ? String(r.coupon) : null,
			name: r.name ? String(r.name).trim().split(/\s+/)[0] : null,
			paidWithoutSeats: !!r.paid_without_seats,
		}));
	});

/**
 * "Buscar mi reserva" on another device: its code and the email it was made with give back its
 * private id (and nothing at all when either is wrong, so it can't be used to probe codes).
 */
export const findTrip = createServerFn({ method: "POST" })
	.validator((raw: unknown) => checkLookup(raw))
	.handler(async ({ data }): Promise<{ id: string } | null> => {
		await fromSite();
		if (!data) return null;
		// ponytail: no rate limit; codes are 1 in a million and need the email too. Add Turnstile or a
		// Rate Limiting binding here if lookups get scripted.
		const DB = await db();
		const r = await DB.prepare(
			`SELECT id FROM bookings WHERE agency_id = ? AND code = ? AND status != 'held'
			 AND lower(json_extract(contact, '$.email')) = ?`,
		)
			.bind(AGENCY.id, data.code, data.email)
			.first<{ id: string }>();
		return r ? { id: r.id } : null;
	});

/** Join a tour's waitlist (again: updates the months and WhatsApp). */
export const joinWaitlist = createServerFn({ method: "POST" })
	.validator((raw: unknown) => {
		const input = checkWaitlist(raw);
		if (!input) throw new Error("Revisá los datos e intentá de nuevo.");
		return { ...input, token: (raw as { token?: unknown }).token };
	})
	.handler(async ({ data }) => {
		await fromSite();
		// The address gets emailed when there's room: people only, not scripts signing up others.
		await requireHuman(data.token, "waitlist");
		// ponytail: no email on joining (they hear when there is room, from waitlist.ts); add one if people
		// ask whether it worked.
		const DB = await db();
		const r = await DB.prepare(WAITLIST_SQL)
			.bind(
				AGENCY.id,
				data.tourId,
				data.email,
				data.whatsapp,
				JSON.stringify(data.months),
				new Date().toISOString(),
			)
			.run();
		if (r.meta.changes !== 1)
			throw new Error("Ese tour ya no está disponible.");
		return { ok: true as const };
	});
