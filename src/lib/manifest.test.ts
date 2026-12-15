// Run with: pnpm test.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
	type ManifestBooking,
	manifest,
	weekName,
	weekStart,
} from "./manifest.ts";

const NOW = "2027-01-05T12:00:00.000Z";
const LATER = "2027-01-05T13:00:00.000Z";
const EARLIER = "2027-01-05T11:00:00.000Z";
const contact = (name: string) => ({
	name,
	email: `${name}@example.com`,
	phone: "",
	docType: "ci",
	doc: "1",
	companions: [],
});
let n = 0;
const b = (p: Partial<ManifestBooking>): ManifestBooking => ({
	id: `b${++n}`,
	code: `WF-${n}`,
	status: "confirmed",
	departureId: "d1",
	adults: 1,
	children: 0,
	total: 1000,
	contact: contact(`p${n}`),
	holdUntil: null,
	createdAt: `2027-01-0${n}T00:00:00.000Z`,
	...p,
});

test("seats are counted like the site counts them", () => {
	const { seats, passengers } = manifest(
		12,
		[
			b({ adults: 2, children: 1 }), // paid: 3
			b({ status: "received", holdUntil: LATER, adults: 2 }), // waiting: 2
			b({ status: "received", holdUntil: EARLIER }), // expired: seats free
			b({ status: "held", holdUntil: LATER, contact: null }), // in checkout: 1
			b({ status: "held", holdUntil: EARLIER, contact: null }), // abandoned
			b({ status: "cancelled", adults: 4 }),
		],
		NOW,
	);
	assert.deepEqual(seats, {
		capacity: 12,
		paid: 3,
		pending: 3,
		inCheckout: 1,
		free: 6,
	});
	// Only sent bookings, paid first, expired last.
	assert.deepEqual(
		passengers.map((p) => [p.status, p.expired, p.seats]),
		[
			["confirmed", false, 3],
			["received", false, 2],
			["received", true, 1],
		],
	);
});

test("free seats never go below zero when capacity was lowered", () => {
	assert.equal(manifest(2, [b({ adults: 3 })], NOW).seats.free, 0);
});

test("weeks start on Monday and the next two have names", () => {
	assert.equal(weekStart("2027-01-10"), "2027-01-04"); // Sunday
	assert.equal(weekStart("2027-01-04"), "2027-01-04"); // Monday
	assert.equal(weekName("2027-01-10", "2027-01-05"), "Esta semana");
	assert.equal(weekName("2027-01-11", "2027-01-05"), "La semana que viene");
	assert.equal(weekName("2027-01-18", "2027-01-05"), null);
});
