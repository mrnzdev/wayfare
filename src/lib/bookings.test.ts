// Run with: pnpm test. The seat rules run on a real SQLite database with the real migrations, so this
// is the same SQL D1 runs.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import {
	bookingCode,
	checkContact,
	checkLookup,
	checkWaitlist,
	DEPARTURES_SQL,
	departureView,
	HOLD_SQL,
	SUBMIT_SQL,
	WAITLIST_SQL,
} from "./bookings.ts";

const A = "agencia";
const TODAY = "2027-01-01";
const NOW = "2027-01-01T12:00:00.000Z";
const LATER = "2027-01-01T12:30:00.000Z";
const BEFORE = "2027-01-01T11:00:00.000Z";

function fresh() {
	const db = new DatabaseSync(":memory:");
	db.exec("PRAGMA foreign_keys = ON;");
	const dir = new URL("../../migrations/", import.meta.url);
	for (const f of readdirSync(dir).sort())
		db.exec(readFileSync(new URL(f, dir), "utf8"));
	const tour = (id: string, published = 1) =>
		db
			.prepare(
				"INSERT INTO tours (agency_id, id, data, content, published) VALUES (?, ?, ?, ?, ?)",
			)
			.run(
				A,
				id,
				JSON.stringify({ groupSize: 12 }),
				JSON.stringify({ childPrice: 70 }),
				published,
			);
	tour("kayak");
	tour("borrador", 0);
	const dep = (
		id: string,
		tourId: string,
		date: string,
		capacity: number,
		status = "available",
	) =>
		db
			.prepare(
				"INSERT INTO departures (agency_id, id, tour_id, date, price, status, capacity) VALUES (?, ?, ?, ?, 100, ?, ?)",
			)
			.run(A, id, tourId, date, status, capacity);
	dep("d10", "kayak", "2027-02-01", 10);
	dep("d20", "kayak", "2027-03-01", 20);
	dep("pasada", "kayak", "2026-12-01", 10);
	dep("cerrada", "kayak", "2027-02-08", 10, "soldout");
	dep("oculta", "borrador", "2027-02-01", 10);
	let n = 0;
	const hold = (dep: string, adults: number, children = 0, until = LATER) =>
		db
			.prepare(HOLD_SQL)
			.run(A, `b${++n}`, `WF-${n}`, dep, adults, children, until, NOW, TODAY)
			.changes;
	const seats = (dep: string) =>
		(
			db.prepare(DEPARTURES_SQL).all(A, "", "", NOW) as {
				id: string;
				booked: number;
			}[]
		).find((d) => d.id === dep)?.booked;
	return { db, hold, seats };
}

test("holds never take more seats than the departure has", () => {
	const { hold, seats } = fresh();
	assert.equal(hold("d10", 6), 1);
	assert.equal(hold("d10", 5), 0, "only 4 left");
	assert.equal(hold("d10", 3, 1), 1, "4 fit exactly");
	assert.equal(seats("d10"), 10);
	assert.equal(hold("d10", 1), 0, "full");
});

test("an expired hold gives its seats back without any cleanup", () => {
	const { hold, seats } = fresh();
	assert.equal(hold("d10", 8, 0, BEFORE), 1, "already past its hold time");
	assert.equal(seats("d10"), 0);
	assert.equal(hold("d10", 10), 1);
});

test("holds refuse groups over the tour's size, closed, past and unpublished dates", () => {
	const { hold } = fresh();
	assert.equal(hold("d20", 13), 0, "group size is 12");
	assert.equal(hold("d20", 12), 1);
	assert.equal(hold("cerrada", 1), 0);
	assert.equal(hold("pasada", 1), 0);
	assert.equal(hold("oculta", 1), 0);
	assert.equal(hold("no-existe", 1), 0);
});

test("the total is worked out by the database: adults at the date's price, children at the tour's", () => {
	const { db, hold } = fresh();
	hold("d20", 2, 1);
	const b = db.prepare("SELECT total FROM bookings WHERE id = 'b1'").get() as {
		total: number;
	};
	assert.equal(b.total, 2 * 100 + 70);
});

test("sending: a live hold goes through; an expired one only while its seats are still free", () => {
	const { db, hold } = fresh();
	const send = (id: string) =>
		db.prepare(SUBMIT_SQL).run(A, id, "{}", LATER, NOW, TODAY).changes;
	hold("d10", 4); // b1, live
	assert.equal(send("b1"), 1);
	assert.equal(
		send("b1"),
		1,
		"again: a new time to pay, while the seats are still its own",
	);
	hold("d10", 3, 0, BEFORE); // b2, expired, seats still free
	assert.equal(send("b2"), 1);
	hold("d10", 3, 0, BEFORE); // b3, expired…
	hold("d10", 3); // b4 takes the last 3 seats meanwhile
	assert.equal(send("b3"), 0, "its seats are gone");
	const status = db
		.prepare("SELECT status FROM bookings WHERE id = 'b3'")
		.get() as {
		status: string;
	};
	assert.equal(status.status, "held");
});

test("a departure with bookings can't be deleted", () => {
	const { db, hold } = fresh();
	hold("d10", 2);
	assert.throws(
		() => db.prepare("DELETE FROM departures WHERE id = 'd10'").run(),
		/FOREIGN KEY/,
	);
	db.prepare("DELETE FROM departures WHERE id = 'd20'").run();
});

test("seats left decide «últimos lugares» and «agotada»; staff only guarantee or close", () => {
	const row = {
		id: "x",
		date: "2027-01-01",
		end_date: null,
		price: 1,
		status: "available",
	};
	const v = (capacity: number, booked: number, status = "available") =>
		departureView({ ...row, status, capacity, booked });
	assert.deepEqual([v(10, 2).status, v(10, 2).spotsLeft], ["available", 8]);
	assert.equal(v(10, 6).status, "few");
	assert.equal(v(10, 10).status, "soldout");
	assert.equal(v(10, 0, "guaranteed").status, "guaranteed");
	assert.equal(
		v(10, 7, "guaranteed").status,
		"few",
		"few seats beats guaranteed",
	);
	assert.equal(v(10, 0, "soldout").status, "soldout", "closed by staff");
	assert.equal(v(5, 9).spotsLeft, 0);
});

test("booking codes: WF- and 4 characters people can read out", () => {
	for (let i = 0; i < 200; i++)
		assert.match(bookingCode(), /^WF-[A-HJ-NP-Z2-9]{4}$/);
});

test("checkout input: required details and the terms (payment is chosen at Mercado Pago)", () => {
	const ok = checkContact(
		{
			name: " Ana Pérez ",
			email: "ana@example.com",
			terms: true,
			companions: [
				{ name: "Luis", docType: "pas", doc: "X1" },
				{ name: "extra" },
			],
		},
		2,
	);
	assert.ok(ok.ok);
	assert.equal(ok.contact.name, "Ana Pérez");
	assert.equal(
		ok.contact.companions.length,
		1,
		"one companion for a group of 2",
	);
	assert.equal(ok.contact.companions[0].docType, "pas");
	const bad = checkContact({ name: "A", email: "nope" }, 1);
	assert.ok(!bad.ok);
	assert.deepEqual(Object.keys(bad.errors).sort(), ["email", "name", "terms"]);
});

test("the waitlist keeps one entry per person and tour, and only for published tours", () => {
	const { db } = fresh();
	const join = (tour: string, email: string, months: string[]) =>
		db
			.prepare(WAITLIST_SQL)
			.run(A, tour, email, null, JSON.stringify(months), NOW).changes;
	assert.equal(join("kayak", "ana@x.uy", ["2027-02"]), 1);
	// Again: updated, not repeated.
	assert.equal(join("kayak", "ana@x.uy", ["2027-03"]), 1);
	assert.equal(join("borrador", "ana@x.uy", []), 0);
	assert.equal(join("no-existe", "ana@x.uy", []), 0);
	const rows = db.prepare("SELECT tour_id, months FROM waitlist").all();
	assert.deepEqual(
		rows.map((r) => ({ ...r })),
		[{ tour_id: "kayak", months: '["2027-03"]' }],
	);
});

test("waitlist input: a real email, a phone long enough, months as YYYY-MM", () => {
	assert.deepEqual(
		checkWaitlist({
			tourId: "kayak",
			email: " Ana@X.uy ",
			whatsapp: "+598 99 123 456",
			months: ["2027-02", "any", 3],
		}),
		{
			tourId: "kayak",
			email: "ana@x.uy",
			whatsapp: "+598 99 123 456",
			months: ["2027-02"],
		},
	);
	assert.equal(checkWaitlist({ tourId: "kayak", email: "ana" }), null);
	assert.equal(
		checkWaitlist({ tourId: "kayak", email: "ana@x.uy", whatsapp: "123" }),
		null,
	);
	assert.equal(checkWaitlist({ tourId: "../x", email: "ana@x.uy" }), null);
});

test("booking lookup takes the code however it's typed", () => {
	for (const code of ["WF-7Q2K", "wf7q2k", "7q2k", " wf 7q2k "])
		assert.deepEqual(checkLookup({ code, email: "Ana@X.uy" }), {
			code: "WF-7Q2K",
			email: "ana@x.uy",
		});
	// A code that itself starts with W F is still read whole.
	assert.equal(checkLookup({ code: "WFAB", email: "a@b.co" })?.code, "WF-WFAB");
	assert.equal(checkLookup({ code: "WF-7Q", email: "a@b.co" }), null);
	assert.equal(checkLookup({ code: "WF-7Q2K", email: "" }), null);
});
