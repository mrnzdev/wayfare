// Who's on each departure: its seats by state and the people booked, for the panel's home.
// Pure, so manifest.test.ts runs it without D1.

import type { BookingStatus, Contact } from "./bookings.ts";

export type ManifestBooking = {
	id: string;
	code: string;
	status: BookingStatus;
	departureId: string;
	adults: number;
	children: number;
	total: number;
	contact: Contact | null;
	holdUntil: string | null;
	createdAt: string;
	/** Paid after its seats were taken: the agency owes them another date or the money back. */
	paidWithoutSeats?: boolean;
};

/** A sent booking on the departure. `expired`: it waited for payment past its hold, so its seats are free again. */
export type Passenger = ManifestBooking & { seats: number; expired: boolean };

export type Seats = {
	capacity: number;
	/** Paid: the seats are theirs. */
	paid: number;
	/** Waiting for payment, or someone filling in the checkout right now. */
	pending: number;
	/** Of those pending, still in the checkout (no contact yet). */
	inCheckout: number;
	free: number;
};

const seatsOf = (b: ManifestBooking) => b.adults + b.children;
const live = (b: ManifestBooking, now: string) =>
	(b.status === "held" || b.status === "received") && (b.holdUntil ?? "") > now;

/** Seats by state (counted like the site counts them) and the sent bookings: paid first, then waiting, then expired. */
export function manifest(
	capacity: number,
	bookings: ManifestBooking[],
	now: string,
): { seats: Seats; passengers: Passenger[] } {
	let paid = 0;
	let pending = 0;
	let inCheckout = 0;
	for (const b of bookings) {
		if (b.status === "confirmed") paid += seatsOf(b);
		else if (live(b, now)) {
			pending += seatsOf(b);
			if (b.status === "held") inCheckout += seatsOf(b);
		}
	}
	const rank = (p: Passenger) =>
		p.status === "confirmed" ? 0 : p.expired ? 2 : 1;
	const passengers = bookings
		.filter((b) => b.status === "received" || b.status === "confirmed")
		.map((b) => ({
			...b,
			seats: seatsOf(b),
			expired: b.status === "received" && !live(b, now),
		}))
		.sort(
			(a, b) => rank(a) - rank(b) || a.createdAt.localeCompare(b.createdAt),
		);
	return {
		seats: {
			capacity,
			paid,
			pending,
			inCheckout,
			free: Math.max(0, capacity - paid - pending),
		},
		passengers,
	};
}

const iso = (d: Date) =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** The Monday of a date's week (ISO date in, ISO date out). */
export function weekStart(date: string) {
	const [y, m, d] = date.split("-").map(Number);
	const t = new Date(y, m - 1, d);
	t.setDate(d - ((t.getDay() + 6) % 7));
	return iso(t);
}

/** "Esta semana", "La semana que viene", or null (the caller names it by its Monday). */
export function weekName(date: string, today: string) {
	const w = weekStart(date);
	const now = weekStart(today);
	if (w === now) return "Esta semana";
	const [y, m, d] = now.split("-").map(Number);
	if (w === iso(new Date(y, m - 1, d + 7))) return "La semana que viene";
	return null;
}
