// Telling the waitlist: dates with room (just added, or a seat freed up) go to the people waiting for
// that tour and month, once per person and date. The daily job runs it for every tour; saving dates
// or cancelling a booking in the panel runs it right away for that tour.
import { AGENCY } from "#/data/agency";
import { booked } from "#/lib/bookings";
import { type OpenDate, waitlistMail } from "#/lib/emails";
import { db, today } from "./catalog";
import { send } from "./email";

type Row = {
	tour_id: string;
	title: string;
	email: string;
	id: string;
	date: string;
	end_date: string | null;
	spots: number;
};

/** Email everyone waiting (for `tourId`, or all tours) about dates with room they haven't heard of. */
export async function notifyWaitlist(opts: {
	origin: string;
	tourId?: string;
}) {
	const DB = await db();
	const now = new Date().toISOString();
	const { results } = await DB.prepare(
		`SELECT w.tour_id, json_extract(t.data, '$.title') AS title, w.email,
		 d.id, d.date, d.end_date, d.capacity - ${booked("?4")} AS spots
		 FROM waitlist w
		 JOIN tours t ON t.agency_id = w.agency_id AND t.id = w.tour_id AND t.published = 1
		 JOIN departures d ON d.agency_id = w.agency_id AND d.tour_id = w.tour_id
		 WHERE w.agency_id = ?1 AND (?2 = '' OR w.tour_id = ?2)
		 AND d.date > ?3 AND d.status != 'soldout' AND spots > 0
		 AND (w.months = '[]' OR substr(d.date, 1, 7) IN (SELECT value FROM json_each(w.months)))
		 AND NOT EXISTS (SELECT 1 FROM waitlist_notices n WHERE n.agency_id = w.agency_id
		   AND n.email = w.email AND n.departure_id = d.id)
		 ORDER BY w.tour_id, w.email, d.date LIMIT 1000`,
	)
		.bind(AGENCY.id, opts.tourId ?? "", today(), now)
		.all<Row>();
	// One email per person and tour, with every new date in it.
	const people = new Map<string, Row[]>();
	for (const r of results) {
		const k = `${r.tour_id} ${r.email}`;
		people.set(k, [...(people.get(k) ?? []), r]);
	}
	let sent = 0;
	for (const rows of people.values()) {
		// Claimed before sending: two runs at once (the panel and the daily job) can't both tell them.
		const claims = await DB.batch(
			rows.map((r) =>
				DB.prepare(
					"INSERT OR IGNORE INTO waitlist_notices (agency_id, tour_id, email, departure_id, sent_at) VALUES (?, ?, ?, ?, ?)",
				).bind(AGENCY.id, r.tour_id, r.email, r.id, now),
			),
		);
		const dates: OpenDate[] = rows
			.filter((_, i) => claims[i].meta.changes === 1)
			.map((r) => ({
				id: r.id,
				date: r.date,
				endDate: r.end_date,
				spots: r.spots,
			}));
		if (!dates.length) continue;
		const { tour_id: id, title, email } = rows[0];
		await send(email, waitlistMail({ id, title }, dates, AGENCY, opts.origin));
		sent++;
	}
	return sent;
}

/** From the panel: tell the tour's waitlist (or every tour's) after the response, without holding it up. */
export async function notifyWaitlistLater(tourId?: string) {
	const { getRequest } = await import("@tanstack/react-start/server");
	const { waitUntil } = await import("cloudflare:workers");
	const origin = new URL(getRequest().url).origin;
	waitUntil(
		notifyWaitlist({ origin, tourId }).catch((e) =>
			console.error(`[waitlist] ${tourId ?? "all"}: ${(e as Error).message}`),
		),
	);
}
