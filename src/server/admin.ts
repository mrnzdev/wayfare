// The admin's server functions: listing and editing tours and departures. Every one starts with
// requireAdmin, every query is scoped to the agency, and every write is checked (lib/tour-input).
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import type { Departure } from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import { accessToken, isSameOrigin, verifyAccessJwt } from "#/lib/access";
import { parseCoords, type Tour, type TourContent } from "#/lib/catalog";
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
	toDeparture,
} from "./catalog";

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

export const adminSession = createServerFn().handler(async () => ({
	...(await requireAdmin(false)),
	agency: AGENCY.name,
}));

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

export type AdminTourDetail = AdminTour & { content: TourContent };

export const adminTour = createServerFn()
	.validator((id: unknown) => String(id).slice(0, 80))
	.handler(async ({ data: id }): Promise<AdminTourDetail | null> => {
		await requireAdmin(false);
		const [r] = await loadTours({ published: false, upcoming: false, id });
		return r
			? {
					tour: r.tour,
					published: r.row.published === 1,
					content: JSON.parse(r.row.content) as TourContent,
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
	.handler(async ({ data }): Promise<Saved & { departure?: Departure }> => {
		await requireAdmin(true);
		const checked = checkDeparture(data);
		if (!checked.ok) return checked;
		const d = checked.value;
		const days = await tourDays(d.tourId);
		if (days === null)
			return { ok: false, errors: { tourId: "Ese tour ya no existe." } };
		const end = d.endDate ?? (days > 1 ? returnDate(d.date, days) : null);
		const id = d.id ?? `${d.tourId}-${crypto.randomUUID().slice(0, 8)}`;
		const values = [d.date, end, d.price, d.status, d.spotsLeft ?? null];
		const DB = await db();
		const r = d.id
			? await DB.prepare(
					`UPDATE departures SET date = ?4, end_date = ?5, price = ?6, status = ?7, spots_left = ?8
					 WHERE agency_id = ?1 AND id = ?2 AND tour_id = ?3`,
				)
					.bind(AGENCY.id, id, d.tourId, ...values)
					.run()
			: await DB.prepare(
					`INSERT INTO departures (agency_id, id, tour_id, date, end_date, price, status, spots_left)
					 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
				)
					.bind(AGENCY.id, id, d.tourId, ...values)
					.run();
		if (r.meta.changes !== 1)
			return { ok: false, errors: { id: "Esa salida ya no existe." } };
		const row = await DB.prepare(
			"SELECT * FROM departures WHERE agency_id = ? AND id = ?",
		)
			.bind(AGENCY.id, id)
			.first<DepartureRow>();
		return { ok: true, id, ...(row ? { departure: toDeparture(row) } : {}) };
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
		// ponytail: deletes outright; once bookings exist (step 4), refuse when a departure has any.
		const DB = await db();
		const r = await DB.prepare(
			"DELETE FROM departures WHERE agency_id = ? AND tour_id = ? AND id = ?",
		)
			.bind(AGENCY.id, data.tourId, data.id)
			.run();
		return { ok: r.meta.changes === 1 };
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
					`INSERT INTO departures (agency_id, id, tour_id, date, end_date, price, status, spots_left)
					 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
				).bind(
					AGENCY.id,
					`${d.tourId}-${crypto.randomUUID().slice(0, 8)}`,
					d.tourId,
					date,
					days > 1 ? returnDate(date, days) : null,
					d.price,
					d.status,
					d.spotsLeft ?? null,
				),
			),
		);
		return { ok: true, id: d.tourId, count: dates.length };
	});
