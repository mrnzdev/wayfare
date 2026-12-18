// The daily reminders (a Cron Trigger runs them, see server.ts): the trip two days before its
// departure, and a cash coupon before it expires. Each booking gets each reminder once: the row in
// booking_emails is claimed before sending, so a rerun never sends it again.
import { AGENCY } from "#/data/agency";
import { reminderMail } from "#/lib/emails";
import { loadBooking } from "./bookings";
import { db } from "./catalog";
import { send, toMail } from "./email";
import { notifyWaitlist } from "./waitlist";

const DAY = 86_400_000;

/** Due today: confirmed trips leaving within two days, and coupons expiring within two days. */
export async function sendReminders(now = new Date()) {
	const { env } = await import("cloudflare:workers");
	// No request to take it from: the site's own address, for the links in the emails.
	const origin = env.SITE_ORIGIN || `https://${AGENCY.domain}`;
	const today = now.toISOString().slice(0, 10);
	const inTwoDays = new Date(now.getTime() + 2 * DAY);
	const DB = await db();
	const [{ results: trips }, { results: coupons }] = await Promise.all([
		// Two days ahead, or one if yesterday's run was missed. Booked the day before: the
		// confirmation just told them everything.
		DB.prepare(
			`SELECT b.id FROM bookings b
			 JOIN departures d ON d.agency_id = b.agency_id AND d.id = b.departure_id
			 WHERE b.agency_id = ?1 AND b.status = 'confirmed' AND d.date > ?2 AND d.date <= ?3
			 AND NOT EXISTS (SELECT 1 FROM booking_emails e WHERE e.agency_id = b.agency_id
			   AND e.booking_id = b.id AND e.kind = 'trip')`,
		)
			.bind(AGENCY.id, today, inTwoDays.toISOString().slice(0, 10))
			.all<{ id: string }>(),
		DB.prepare(
			`SELECT b.id, p.expires FROM bookings b
			 JOIN payments p ON p.agency_id = b.agency_id AND p.booking_id = b.id
			 WHERE b.agency_id = ?1 AND b.status = 'received'
			 AND p.status IN ('pending', 'in_process') AND p.expires > ?2 AND p.expires <= ?3
			 AND NOT EXISTS (SELECT 1 FROM booking_emails e WHERE e.agency_id = b.agency_id
			   AND e.booking_id = b.id AND e.kind = 'coupon')`,
		)
			.bind(AGENCY.id, now.toISOString(), inTwoDays.toISOString())
			.all<{ id: string; expires: string }>(),
	]);
	const due = [
		...trips.map((r) => ({ id: r.id, kind: "trip" as const, expires: "" })),
		...coupons.map((r) => ({ ...r, kind: "coupon" as const })),
	];
	for (const r of due) {
		// ponytail: claimed before sending, so a send that fails isn't retried (it's logged). Add a
		// retry when a missed reminder matters more than a repeated one.
		const claim = await DB.prepare(
			"INSERT OR IGNORE INTO booking_emails (agency_id, booking_id, kind, sent_at) VALUES (?, ?, ?, ?)",
		)
			.bind(AGENCY.id, r.id, r.kind, now.toISOString())
			.run();
		if (claim.meta.changes !== 1) continue;
		const view = await loadBooking(r.id);
		const mail = view && toMail(view);
		if (!mail) continue;
		await send(
			mail.email,
			reminderMail(r.kind, mail, AGENCY, origin, r.expires),
		);
	}
	// Seats freed since yesterday (expired holds, cancellations) reach the waitlist here.
	const waitlist = await notifyWaitlist({ origin });
	return { trips: trips.length, coupons: coupons.length, waitlist };
}
