// Reading the catalog from D1. Server functions: the browser calls them over RPC, the database never
// reaches the client bundle (it's imported inside the handlers).
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import type { Departure } from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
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
export type DepartureRow = {
	id: string;
	tour_id: string;
	date: string;
	end_date: string | null;
	price: number;
	status: NonNullable<Departure["status"]>;
	spots_left: number | null;
};

export const toDeparture = (r: DepartureRow): Departure => ({
	id: r.id,
	date: r.date,
	...(r.end_date ? { endDate: r.end_date } : {}),
	price: r.price,
	status: r.status,
	...(r.spots_left === null ? {} : { spotsLeft: r.spots_left }),
});

// ponytail: "today" in UTC; use the agency's time zone if a departure on the day itself matters.
const today = () => new Date().toISOString().slice(0, 10);

/** Tours (all, or `published` only) with their departures, as the site uses them. */
export const loadTours = createServerOnlyFn(
	async (opts: { published: boolean; upcoming: boolean; id?: string }) => {
		const DB = await db();
		// An empty value switches its filter off. D1 wants exactly as many values bound as the query
		// has parameters, so the tours query gets the first two.
		const pub = opts.published ? " AND published = 1" : "";
		const args = [AGENCY.id, opts.id ?? "", opts.upcoming ? today() : ""];
		const tourWhere = `agency_id = ?1 AND (?2 = '' OR id = ?2)${pub}`;
		const depWhere =
			"agency_id = ?1 AND (?2 = '' OR tour_id = ?2) AND (?3 = '' OR date >= ?3)";
		const [tours, deps] = await DB.batch([
			DB.prepare(
				`SELECT * FROM tours WHERE ${tourWhere} ORDER BY position, id`,
			).bind(...args.slice(0, 2)),
			DB.prepare(
				`SELECT * FROM departures WHERE ${depWhere} ORDER BY date, id`,
			).bind(...args),
		]);
		const byTour = new Map<string, Departure[]>();
		for (const d of deps.results as DepartureRow[])
			byTour.set(d.tour_id, [...(byTour.get(d.tour_id) ?? []), toDeparture(d)]);
		return (tours.results as TourRow[]).map((r) => ({
			row: r,
			tour: assembleTour(
				r.id,
				JSON.parse(r.data) as TourData,
				byTour.get(r.id) ?? [],
			),
		}));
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
		return found
			? tourDetail(found.tour, JSON.parse(found.row.content) as TourContent)
			: null;
	});
