// The admin's server functions: listing and editing tours and departures. Every one starts with
// requireAdmin, every query is scoped to the agency, and every write is checked (lib/tour-input).
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { AGENCY } from "#/data/agency";
import { accessToken, isSameOrigin, verifyAccessJwt } from "#/lib/access";
import type { BookingStatus, Contact, Payment } from "#/lib/bookings";
import { parseCoords, type Tour, type TourContent } from "#/lib/catalog";
import { type ManifestBooking, manifest, type Seats } from "#/lib/manifest";
import {
	checkDeparture,
	checkTour,
	type Errors,
	returnDate,
	weeklyDates,
} from "#/lib/tour-input";
import {
	type DepartureRow,
	db,
	loadTours,
	type TourRow,
	today,
} from "./catalog";
import { emailBooking } from "./email";
import { notifyWaitlistLater } from "./waitlist";

/**
 * The signed-in staff member, or an error. With Cloudflare Access configured, its token must verify;
 * without it, only the local dev server opens (production fails closed). Writes must also come from
 * the admin's own pages.
 */
const requireAdmin = createServerOnlyFn(async (write: boolean) => {
	const { getRequest } = await import("@tanstack/react-start/server");
	const { env } = await import("cloudflare:workers");
	const req = getRequest();
	if (write && !isSameOrigin(req))
		throw new Error("Pedido rechazado: no salió del panel.");
	if (env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD) {
		const who = await verifyAccessJwt(accessToken(req), {
			team: env.ACCESS_TEAM_DOMAIN,
			aud: env.ACCESS_AUD,
		});
		if (!who) throw new Error("No tenés acceso a este panel.");
		return who;
	}
	if (import.meta.env.DEV) return { email: "dev@localhost" };
	throw new Error("El panel no está configurado (falta Cloudflare Access).");
});

export type Saved = { ok: true; id: string } | { ok: false; errors: Errors };

/** Who's signed in, and how many bookings are sent but unpaid (the number on the panel's menu). */
export const adminSession = createServerFn().handler(async () => {
	const who = await requireAdmin(false);
	const unpaid = await (await db())
		.prepare(
			"SELECT count(*) AS n FROM bookings WHERE agency_id = ? AND status = 'received'",
		)
		.bind(AGENCY.id)
		.first<{ n: number }>();
	return { ...who, agency: AGENCY.name, unpaid: unpaid?.n ?? 0 };
});

export type AdminTour = { tour: Tour; published: boolean };

/** Every tour (published or not) with all its departures, past ones included. */
export const adminTours = createServerFn().handler(
	async (): Promise<AdminTour[]> => {
		await requireAdmin(false);
		const rows = await loadTours({ published: false, upcoming: false });
		return rows.map((r) => ({
			tour: r.tour,
			published: r.row.published === 1,
		}));
	},
);

/** The tour, its page content, and its departures as stored (capacity, what staff set, seats booked). */
export type AdminTourDetail = AdminTour & {
	content: TourContent;
	departures: (DepartureRow & { seats: Seats })[];
};

export const adminTour = createServerFn()
	.validator((id: unknown) => String(id).slice(0, 80))
	.handler(async ({ data: id }): Promise<AdminTourDetail | null> => {
		await requireAdmin(false);
		const [[r], byDep] = await Promise.all([
			loadTours({ published: false, upcoming: false, id }),
			bookingsByDeparture({ tourId: id }),
		]);
		const now = new Date().toISOString();
		return r
			? {
					tour: r.tour,
					published: r.row.published === 1,
					content: JSON.parse(r.row.content) as TourContent,
					departures: r.departures.map((d) => ({
						...d,
						seats: manifest(d.capacity, byDep.get(d.id) ?? [], now).seats,
					})),
				}
			: null;
	});

/** Create (`create: true`) or update a tour. The address (slug) is fixed once created: links and departures use it. */
export const saveTour = createServerFn({ method: "POST" })
	.validator((raw: unknown) => raw as { create?: boolean; tour?: unknown })
	.handler(async ({ data }): Promise<Saved> => {
		await requireAdmin(true);
		const checked = checkTour(data.tour);
		if (!checked.ok) return checked;
		const { slug, published, data: tourData, content } = checked.value;
		const DB = await db();
		const existing = await DB.prepare(
			"SELECT content FROM tours WHERE agency_id = ? AND id = ?",
		)
			.bind(AGENCY.id, slug)
			.first<Pick<TourRow, "content">>();
		if (data.create && existing)
			return {
				ok: false,
				errors: { slug: "Ya hay un tour con esa dirección." },
			};
		if (!data.create && !existing)
			return { ok: false, errors: { slug: "Ese tour ya no existe." } };
		// Stops, itinerary and reviews aren't edited here yet: keep what the tour had. A new tour starts
		// with its own place as the only stop.
		const pos = parseCoords(tourData.coords) ?? { lat: 0, lng: 0 };
		const kept: Omit<TourContent, keyof typeof content> = existing
			? JSON.parse(existing.content)
			: {
					stops: [{ name: tourData.place, ...pos, day: "Destino" }],
					itinerary: [],
					reviews: [],
				};
		const json = [
			JSON.stringify(tourData),
			JSON.stringify({ ...kept, ...content }),
		];
		if (data.create)
			await DB.prepare(
				`INSERT INTO tours (agency_id, id, data, content, published, position)
				 VALUES (?1, ?2, ?3, ?4, ?5, (SELECT coalesce(max(position), -1) + 1 FROM tours WHERE agency_id = ?1))`,
			)
				.bind(AGENCY.id, slug, ...json, published ? 1 : 0)
				.run();
		else
			await DB.prepare(
				`UPDATE tours SET data = ?3, content = ?4, published = ?5,
				 updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE agency_id = ?1 AND id = ?2`,
			)
				.bind(AGENCY.id, slug, ...json, published ? 1 : 0)
				.run();
		return { ok: true, id: slug };
	});

export const setPublished = createServerFn({ method: "POST" })
	.validator((raw: unknown) => {
		const o = (raw ?? {}) as { id?: unknown; published?: unknown };
		return { id: String(o.id).slice(0, 80), published: o.published === true };
	})
	.handler(async ({ data }) => {
		await requireAdmin(true);
		const DB = await db();
		const r = await DB.prepare(
			"UPDATE tours SET published = ? WHERE agency_id = ? AND id = ?",
		)
			.bind(data.published ? 1 : 0, AGENCY.id, data.id)
			.run();
		return { ok: r.meta.changes === 1 };
	});

async function tourDays(tourId: string) {
	const DB = await db();
	const row = await DB.prepare(
		"SELECT json_extract(data, '$.days') AS days FROM tours WHERE agency_id = ? AND id = ?",
	)
		.bind(AGENCY.id, tourId)
		.first<{ days: number }>();
	return row?.days ?? null;
}

/** Add (no `id`) or change one departure. Without a return date, it's worked out from the tour's days. */
export const saveDeparture = createServerFn({ method: "POST" })
	.validator((raw: unknown) => raw)
	.handler(async ({ data }): Promise<Saved> => {
		await requireAdmin(true);
		const checked = checkDeparture(data);
		if (!checked.ok) return checked;
		const d = checked.value;
		const days = await tourDays(d.tourId);
		if (days === null)
			return { ok: false, errors: { tourId: "Ese tour ya no existe." } };
		const end = d.endDate ?? (days > 1 ? returnDate(d.date, days) : null);
		const id = d.id ?? `${d.tourId}-${crypto.randomUUID().slice(0, 8)}`;
		const values = [d.date, end, d.price, d.status, d.capacity];
		const DB = await db();
		const r = d.id
			? await DB.prepare(
					`UPDATE departures SET date = ?4, end_date = ?5, price = ?6, status = ?7, capacity = ?8
					 WHERE agency_id = ?1 AND id = ?2 AND tour_id = ?3`,
				)
					.bind(AGENCY.id, id, d.tourId, ...values)
					.run()
			: await DB.prepare(
					`INSERT INTO departures (agency_id, id, tour_id, date, end_date, price, status, capacity)
					 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
				)
					.bind(AGENCY.id, id, d.tourId, ...values)
					.run();
		if (r.meta.changes !== 1)
			return { ok: false, errors: { id: "Esa salida ya no existe." } };
		// A new date, more seats, or reopened: whoever is waiting hears now.
		await notifyWaitlistLater(d.tourId);
		return { ok: true, id };
	});

export const deleteDeparture = createServerFn({ method: "POST" })
	.validator((raw: unknown) => {
		const o = (raw ?? {}) as { tourId?: unknown; id?: unknown };
		return {
			tourId: String(o.tourId).slice(0, 80),
			id: String(o.id).slice(0, 80),
		};
	})
	.handler(async ({ data }) => {
		await requireAdmin(true);
		const DB = await db();
		// Holds that never became a booking (expired, or still open: whoever held them is told when
		// they send) don't keep a departure alive. Real bookings do: the database refuses (no cascade).
		try {
			const [, r] = await DB.batch([
				DB.prepare(
					"DELETE FROM bookings WHERE agency_id = ? AND departure_id = ? AND status = 'held'",
				).bind(AGENCY.id, data.id),
				DB.prepare(
					"DELETE FROM departures WHERE agency_id = ? AND tour_id = ? AND id = ?",
				).bind(AGENCY.id, data.tourId, data.id),
			]);
			return { ok: r.meta.changes === 1, error: "" };
		} catch {
			return {
				ok: false,
				error: "Tiene reservas: cerrala («Cerrada») en lugar de borrarla.",
			};
		}
	});

/** The same departure every week from `date` until `until` (at most 60). */
export const addWeekly = createServerFn({ method: "POST" })
	.validator((raw: unknown) => raw as Record<string, unknown>)
	.handler(async ({ data }): Promise<Saved & { count?: number }> => {
		await requireAdmin(true);
		const checked = checkDeparture({
			...data,
			id: undefined,
			endDate: undefined,
		});
		const until = typeof data.until === "string" ? data.until : "";
		if (!checked.ok) return checked;
		const d = checked.value;
		const dates = weeklyDates(d.date, until);
		if (!dates.length)
			return {
				ok: false,
				errors: { until: "Hasta: una fecha desde la primera salida." },
			};
		const days = await tourDays(d.tourId);
		if (days === null)
			return { ok: false, errors: { tourId: "Ese tour ya no existe." } };
		const DB = await db();
		await DB.batch(
			dates.map((date) =>
				DB.prepare(
					`INSERT INTO departures (agency_id, id, tour_id, date, end_date, price, status, capacity)
					 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
				).bind(
					AGENCY.id,
					`${d.tourId}-${crypto.randomUUID().slice(0, 8)}`,
					d.tourId,
					date,
					days > 1 ? returnDate(date, days) : null,
					d.price,
					d.status,
					d.capacity,
				),
			),
		);
		await notifyWaitlistLater(d.tourId);
		return { ok: true, id: d.tourId, count: dates.length };
	});

export type AdminBooking = {
	id: string;
	code: string;
	status: BookingStatus;
	tourId: string;
	tourTitle: string;
	date: string;
	adults: number;
	children: number;
	total: number;
	contact: Contact | null;
	payment: Payment | null;
	/** Waiting for payment: until when (past = the time to pay ran out, the seats are free again). */
	holdUntil: string | null;
	createdAt: string;
	/** Paid with Mercado Pago after its seats were taken: refund it or offer another date. */
	paidWithoutSeats: boolean;
};

/** Sent bookings (not open holds), the ones waiting for an answer first, then by trip date. */
export const adminBookings = createServerFn().handler(
	async (): Promise<AdminBooking[]> => {
		await requireAdmin(false);
		const DB = await db();
		const { results } = await DB.prepare(
			`SELECT b.*, d.date, json_extract(t.data, '$.title') AS tour_title,
			 b.status = 'received' AND EXISTS (SELECT 1 FROM payments p WHERE p.agency_id = b.agency_id
			   AND p.booking_id = b.id AND p.status = 'approved') AS paid_without_seats
			 FROM bookings b
			 JOIN departures d ON d.agency_id = b.agency_id AND d.id = b.departure_id
			 JOIN tours t ON t.agency_id = b.agency_id AND t.id = b.tour_id
			 WHERE b.agency_id = ? AND b.status != 'held'
			 ORDER BY b.status = 'received' DESC, d.date, b.created_at
			 LIMIT 500`,
		)
			.bind(AGENCY.id)
			.all<Record<string, unknown>>();
		// ponytail: the latest 500; page or filter by date once an agency has more.
		return results.map((r) => ({
			id: String(r.id),
			code: String(r.code),
			status: r.status as BookingStatus,
			tourId: String(r.tour_id),
			tourTitle: String(r.tour_title),
			date: String(r.date),
			adults: Number(r.adults),
			children: Number(r.children),
			total: Number(r.total),
			contact: r.contact ? (JSON.parse(String(r.contact)) as Contact) : null,
			payment: r.payment ? (JSON.parse(String(r.payment)) as Payment) : null,
			holdUntil: r.hold_until ? String(r.hold_until) : null,
			createdAt: String(r.created_at),
			paidWithoutSeats: !!r.paid_without_seats,
		}));
	},
);

// Which answer each status can take: confirm what's waiting; cancel anything still on.
const FROM: Record<"confirmed" | "cancelled", BookingStatus[]> = {
	confirmed: ["received"],
	cancelled: ["received", "confirmed"],
};

/**
 * Mark a booking paid (taken outside Mercado Pago, like cash at the office) or cancel it.
 * Cancelling gives its seats back (they're counted from bookings); refunds are done in Mercado Pago.
 */
export const setBookingStatus = createServerFn({ method: "POST" })
	.validator((raw: unknown) => {
		const o = (raw ?? {}) as { id?: unknown; status?: unknown };
		if (o.status !== "confirmed" && o.status !== "cancelled")
			throw new Error("Estado desconocido.");
		return {
			id: String(o.id).slice(0, 80),
			status: o.status as "confirmed" | "cancelled",
		};
	})
	.handler(async ({ data }) => {
		await requireAdmin(true);
		const from = FROM[data.status];
		const DB = await db();
		const r = await DB.prepare(
			`UPDATE bookings SET status = ?1, updated_at = ?2,
			 paid_at = CASE WHEN ?1 = 'confirmed' THEN ?2 ELSE paid_at END,
			 hold_until = CASE WHEN ?1 = 'confirmed' THEN NULL ELSE hold_until END,
			 payment = CASE WHEN ?1 = 'confirmed' THEN json_object('method', 'manual', 'installments', 1) ELSE payment END
			 WHERE agency_id = ?3 AND id = ?4 AND status IN (${from.map((_, i) => `?${i + 5}`).join(", ")})`,
		)
			.bind(data.status, new Date().toISOString(), AGENCY.id, data.id, ...from)
			.run();
		if (r.meta.changes !== 1) return { ok: false };
		// Staff did it: only the traveller hears about it.
		await emailBooking(data.id, data.status, { staff: false });
		// Cancelled: its seats are free, maybe for someone waiting.
		if (data.status === "cancelled") await notifyWaitlistLater();
		return { ok: true };
	});

export type WaitlistEntry = {
	tourId: string;
	tourTitle: string;
	email: string;
	whatsapp: string | null;
	/** "2027-01"…; empty means any month. */
	months: string[];
	createdAt: string;
	/** When they were last emailed about a date with room. */
	notifiedAt: string | null;
};

/** Everyone waiting for a seat, by tour, oldest first (first to sign up, first to hear). */
export const adminWaitlist = createServerFn().handler(
	async (): Promise<WaitlistEntry[]> => {
		await requireAdmin(false);
		const { results } = await (await db())
			.prepare(
				`SELECT w.*, json_extract(t.data, '$.title') AS tour_title,
				 (SELECT max(n.sent_at) FROM waitlist_notices n WHERE n.agency_id = w.agency_id
				   AND n.tour_id = w.tour_id AND n.email = w.email) AS notified_at
				 FROM waitlist w
				 JOIN tours t ON t.agency_id = w.agency_id AND t.id = w.tour_id
				 WHERE w.agency_id = ? ORDER BY tour_title, w.created_at LIMIT 1000`,
			)
			.bind(AGENCY.id)
			.all<Record<string, unknown>>();
		return results.map((r) => ({
			tourId: String(r.tour_id),
			tourTitle: String(r.tour_title),
			email: String(r.email),
			whatsapp: r.whatsapp ? String(r.whatsapp) : null,
			months: JSON.parse(String(r.months)) as string[],
			createdAt: String(r.created_at),
			notifiedAt: r.notified_at ? String(r.notified_at) : null,
		}));
	},
);

/** Take someone off a tour's waitlist (told already, or they booked). */
export const removeFromWaitlist = createServerFn({ method: "POST" })
	.validator((raw: unknown) => {
		const o = (raw ?? {}) as { tourId?: unknown; email?: unknown };
		return {
			tourId: String(o.tourId).slice(0, 80),
			email: String(o.email).slice(0, 200),
		};
	})
	.handler(async ({ data }) => {
		await requireAdmin(true);
		await (await db())
			.prepare(
				"DELETE FROM waitlist WHERE agency_id = ? AND tour_id = ? AND email = ?",
			)
			.bind(AGENCY.id, data.tourId, data.email)
			.run();
		return { ok: true as const };
	});

export type AdminDeparture = {
	id: string;
	tourId: string;
	tourTitle: string;
	published: boolean;
	date: string;
	endDate: string | null;
	/** What staff set: available, guaranteed, or soldout (closed). */
	status: DepartureRow["status"];
} & ReturnType<typeof manifest>;

/** Departures from today on (the next 60), each with its seats by state and who's booked. */
/** Live bookings (not cancelled) by departure: from a date on, or of one tour. */
const bookingsByDeparture = createServerOnlyFn(
	async (where: { from: string } | { tourId: string }) => {
		const DB = await db();
		const [col, value] =
			"from" in where
				? ["d.date >=", where.from]
				: ["d.tour_id =", where.tourId];
		const { results } = await DB.prepare(
			`SELECT b.*,
			 b.status = 'received' AND EXISTS (SELECT 1 FROM payments p WHERE p.agency_id = b.agency_id
			   AND p.booking_id = b.id AND p.status = 'approved') AS paid_without_seats
			 FROM bookings b
			 JOIN departures d ON d.agency_id = b.agency_id AND d.id = b.departure_id
			 WHERE b.agency_id = ?1 AND ${col} ?2 AND b.status != 'cancelled'`,
		)
			.bind(AGENCY.id, value)
			.all<Record<string, unknown>>();
		const byDep = new Map<string, ManifestBooking[]>();
		for (const r of results) {
			const b: ManifestBooking = {
				id: String(r.id),
				code: String(r.code),
				status: r.status as BookingStatus,
				departureId: String(r.departure_id),
				adults: Number(r.adults),
				children: Number(r.children),
				total: Number(r.total),
				contact: r.contact ? (JSON.parse(String(r.contact)) as Contact) : null,
				holdUntil: r.hold_until ? String(r.hold_until) : null,
				createdAt: String(r.created_at),
				paidWithoutSeats: !!r.paid_without_seats,
			};
			byDep.set(b.departureId, [...(byDep.get(b.departureId) ?? []), b]);
		}
		return byDep;
	},
);

export const adminDepartures = createServerFn().handler(
	async (): Promise<AdminDeparture[]> => {
		await requireAdmin(false);
		const DB = await db();
		const [{ results: deps }, byDep] = await Promise.all([
			DB.prepare(
				`SELECT d.*, json_extract(t.data, '$.title') AS tour_title, t.published
				 FROM departures d JOIN tours t ON t.agency_id = d.agency_id AND t.id = d.tour_id
				 WHERE d.agency_id = ?1 AND d.date >= ?2 ORDER BY d.date, tour_title LIMIT 60`,
			)
				.bind(AGENCY.id, today())
				.all<Record<string, unknown>>(),
			bookingsByDeparture({ from: today() }),
		]);
		const now = new Date().toISOString();
		return deps.map((d) => ({
			id: String(d.id),
			tourId: String(d.tour_id),
			tourTitle: String(d.tour_title),
			published: d.published === 1,
			date: String(d.date),
			endDate: d.end_date ? String(d.end_date) : null,
			status: d.status as DepartureRow["status"],
			...manifest(Number(d.capacity), byDep.get(String(d.id)) ?? [], now),
		}));
	},
);
