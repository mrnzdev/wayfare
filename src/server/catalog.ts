// Reading the catalog from D1. Server functions: the browser calls them over RPC, the database never
// reaches the client bundle (it's imported inside the handlers).
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { AGENCY } from "#/data/agency";
import { DEPARTURES_SQL, departureView } from "#/lib/bookings";
import {
	assembleTour,
	type Catalog,
	type TourContent,
	type TourData,
	tourDetail,
} from "#/lib/catalog";

/** The agency's D1 database. Server-only: in the browser bundle this is a stub that throws. */
export const db = createServerOnlyFn(
	async () => (await import("cloudflare:workers")).env.DB,
);

export type TourRow = {
	id: string;
	data: string;
	content: string;
	published: number;
	position: number;
};
/** A departure as stored, with the seats its active bookings take (DEPARTURES_SQL). */
export type DepartureRow = {
	id: string;
	tour_id: string;
	date: string;
	end_date: string | null;
	price: number;
	/** What staff set: available, guaranteed, or soldout (closed). */
	status: "available" | "guaranteed" | "soldout";
	capacity: number;
	booked: number;
};

// ponytail: "today" in UTC; use the agency's time zone if a departure on the day itself matters.
export const today = () => new Date().toISOString().slice(0, 10);

/** Tours (all, or `published` only) with their departures, as the site uses them. */
export const loadTours = createServerOnlyFn(
	async (opts: { published: boolean; upcoming: boolean; id?: string }) => {
		const DB = await db();
		// An empty value switches its filter off. D1 wants exactly as many values bound as the query
		// has parameters, so the tours query gets the first two.
		const pub = opts.published ? " AND published = 1" : "";
		const args = [AGENCY.id, opts.id ?? "", opts.upcoming ? today() : ""];
		const tourWhere = `agency_id = ?1 AND (?2 = '' OR id = ?2)${pub}`;
		const [tours, deps] = await DB.batch([
			DB.prepare(
				`SELECT * FROM tours WHERE ${tourWhere} ORDER BY position, id`,
			).bind(...args.slice(0, 2)),
			DB.prepare(DEPARTURES_SQL).bind(...args, new Date().toISOString()),
		]);
		const byTour = new Map<string, DepartureRow[]>();
		for (const d of deps.results as DepartureRow[])
			byTour.set(d.tour_id, [...(byTour.get(d.tour_id) ?? []), d]);
		return (tours.results as TourRow[]).map((r) => {
			const departures = byTour.get(r.id) ?? [];
			return {
				row: r,
				departures,
				tour: assembleTour(
					r.id,
					JSON.parse(r.data) as TourData,
					departures.map(departureView),
				),
			};
		});
	},
);

/** The agency's published tours with their upcoming departures (every page uses it). */
export const getCatalog = createServerFn().handler(
	async (): Promise<Catalog> => ({
		tours: (await loadTours({ published: true, upcoming: true })).map(
			(x) => x.tour,
		),
	}),
);

/** One published tour's page, or null. */
export const getTourDetail = createServerFn()
	.validator((id: unknown) => String(id).slice(0, 80))
	.handler(async ({ data: id }) => {
		const [found] = await loadTours({ published: true, upcoming: true, id });
		if (!found) return null;
		const waiting = await (await db())
			.prepare(
				"SELECT count(*) AS n FROM waitlist WHERE agency_id = ? AND tour_id = ?",
			)
			.bind(AGENCY.id, id)
			.first<{ n: number }>();
		return tourDetail(found.tour, {
			...(JSON.parse(found.row.content) as TourContent),
			waitingCount: waiting?.n || undefined,
		});
	});
