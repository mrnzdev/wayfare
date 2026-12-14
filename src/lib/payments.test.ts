// Run with: pnpm test. Mercado Pago payments against the real migrations on SQLite, and the webhook
// signature against Node's own HMAC.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { DEPARTURES_SQL, HOLD_SQL, SUBMIT_SQL } from "./bookings.ts";
import {
	type MpPayment,
	paymentStatements,
	preferenceBody,
	verifyWebhook,
} from "./payments.ts";

const A = "agencia";
const TODAY = "2027-01-01";
const NOW = "2027-01-01T12:00:00.000Z";
const PAY_UNTIL = "2027-01-01T12:30:00.000Z";
const AFTER = "2027-01-01T13:00:00.000Z";

// A booking for 2 on a 10-seat departure at $ 1.000, sent and waiting for payment (total 2.000).
function setup() {
	const db = new DatabaseSync(":memory:");
	db.exec("PRAGMA foreign_keys = ON;");
	const dir = new URL("../../migrations/", import.meta.url);
	for (const f of readdirSync(dir).sort())
		db.exec(readFileSync(new URL(f, dir), "utf8"));
	db.prepare(
		"INSERT INTO tours (agency_id, id, data, content) VALUES (?, 'kayak', ?, ?)",
	).run(
		A,
		JSON.stringify({ groupSize: 12 }),
		JSON.stringify({ childPrice: 700 }),
	);
	db.prepare(
		"INSERT INTO departures (agency_id, id, tour_id, date, price, status, capacity) VALUES (?, 'd', 'kayak', '2027-02-01', 1000, 'available', 10)",
	).run(A);
	db.prepare(HOLD_SQL).run(A, "b1", "WF-1", "d", 2, 0, PAY_UNTIL, NOW, TODAY);
	db.prepare(SUBMIT_SQL).run(A, "b1", "{}", PAY_UNTIL, NOW, TODAY);
	const pay = (p: Partial<MpPayment>, at = NOW) => {
		const full: MpPayment = {
			id: 555,
			status: "approved",
			external_reference: "b1",
			transaction_amount: 2000,
			currency_id: "UYU",
			payment_type_id: "credit_card",
			installments: 6,
			...p,
		};
		for (const s of paymentStatements(full, A, at))
			db.prepare(s.sql).run(...(s.args as never[]));
	};
	const booking = () =>
		db
			.prepare(
				"SELECT status, hold_until, paid_at, payment FROM bookings WHERE id = 'b1'",
			)
			.get() as {
			status: string;
			hold_until: string | null;
			paid_at: string | null;
			payment: string | null;
		};
	const seats = (at: string) =>
		(db.prepare(DEPARTURES_SQL).get(A, "", "", at) as { booked: number })
			.booked;
	return { db, pay, booking, seats };
}

test("waiting for payment holds seats only until its deadline", () => {
	const { booking, seats } = setup();
	assert.equal(booking().status, "received");
	assert.equal(seats(NOW), 2);
	assert.equal(
		seats(AFTER),
		0,
		"never paid: the seats come back by themselves",
	);
});

test("an approved payment in pesos for the total confirms the booking for good", () => {
	const { pay, booking, seats } = setup();
	pay({});
	const b = booking();
	assert.equal(b.status, "confirmed");
	assert.equal(b.paid_at, NOW);
	assert.equal(b.hold_until, null);
	assert.deepEqual(JSON.parse(b.payment ?? "{}"), {
		method: "credit_card",
		installments: 6,
	});
	assert.equal(seats(AFTER), 2, "paid seats don't expire");
});

test("too little, or not in pesos, doesn't confirm (the payment is still recorded)", () => {
	const short = setup();
	short.pay({ transaction_amount: 1999 });
	assert.equal(short.booking().status, "received");
	const usd = setup();
	usd.pay({ currency_id: "USD" });
	assert.equal(usd.booking().status, "received");
	const n = usd.db.prepare("SELECT count(*) AS n FROM payments").get() as {
		n: number;
	};
	assert.equal(n.n, 1);
});

test("Mercado Pago's retries change nothing more", () => {
	const { db, pay, booking } = setup();
	pay({});
	pay({});
	pay({ status: "approved" });
	assert.equal(booking().status, "confirmed");
	const n = db.prepare("SELECT count(*) AS n FROM payments").get() as {
		n: number;
	};
	assert.equal(n.n, 1);
});

test("a cash coupon keeps the seats until it expires; a later approval confirms", () => {
	const { pay, booking, seats } = setup();
	pay({
		status: "pending",
		payment_type_id: "ticket",
		date_of_expiration: "2027-01-03T23:59:00.000Z",
	});
	assert.equal(booking().status, "received");
	assert.equal(booking().hold_until, "2027-01-03T23:59:00.000Z");
	assert.equal(seats(AFTER), 2, "still held after the usual 30 minutes");
	pay({ status: "approved", payment_type_id: "ticket", installments: 1 });
	assert.equal(booking().status, "confirmed");
});

test("a coupon issued after the hold ran out doesn't bring the seats back", () => {
	const { pay, booking } = setup();
	pay(
		{ status: "pending", date_of_expiration: "2027-01-03T23:59:00.000Z" },
		AFTER,
	);
	assert.equal(booking().hold_until, PAY_UNTIL);
});

test("paid after the hold ran out: confirms while the seats are free, not once they're gone", () => {
	const late = setup();
	late.pay({}, AFTER);
	assert.equal(late.booking().status, "confirmed", "seats still free");

	const { db, pay, booking } = setup();
	// Someone else takes 9 of the 10 seats after b1's hold ran out.
	db.prepare(HOLD_SQL).run(
		A,
		"b2",
		"WF-2",
		"d",
		9,
		0,
		"2027-01-01T13:30:00.000Z",
		AFTER,
		TODAY,
	);
	pay({}, AFTER);
	assert.equal(booking().status, "received", "no overbooking");
	const p = db
		.prepare("SELECT status FROM payments WHERE id = '555'")
		.get() as { status: string };
	assert.equal(p.status, "approved", "the payment is still recorded");
});

test("a refund or chargeback cancels a paid booking and frees its seats", () => {
	const { pay, booking, seats } = setup();
	pay({});
	pay({ status: "refunded" });
	assert.equal(booking().status, "cancelled");
	assert.equal(seats(AFTER), 0);
});

test("rejected cards change nothing, and a good card after them still confirms", () => {
	const { pay, booking } = setup();
	pay({ id: 1, status: "rejected" });
	assert.equal(booking().status, "received");
	pay({ id: 2 });
	assert.equal(booking().status, "confirmed");
});

test("a payment for a booking that isn't ours is ignored", () => {
	const { db, pay } = setup();
	pay({ external_reference: "someone-else" });
	pay({ external_reference: null });
	const n = db.prepare("SELECT count(*) AS n FROM payments").get() as {
		n: number;
	};
	assert.equal(n.n, 0);
});

const SECRET = "webhook-secret";
const sign = (manifest: string) =>
	createHmac("sha256", SECRET).update(manifest).digest("hex");

test("webhooks: Mercado Pago's signature passes, anything else fails", async () => {
	const ts = "1767268800";
	const good = {
		signature: `ts=${ts},v1=${sign(`id:123456;request-id:req-1;ts:${ts};`)}`,
		requestId: "req-1",
		dataId: "123456",
		secret: SECRET,
	};
	assert.ok(await verifyWebhook(good));
	assert.ok(
		!(await verifyWebhook({ ...good, dataId: "999" })),
		"another payment",
	);
	assert.ok(!(await verifyWebhook({ ...good, requestId: "req-2" })));
	assert.ok(!(await verifyWebhook({ ...good, secret: "guess" })));
	assert.ok(!(await verifyWebhook({ ...good, signature: `ts=${ts}` })));
	assert.ok(!(await verifyWebhook({ ...good, signature: null })));
	assert.ok(
		!(await verifyWebhook({ ...good, secret: "" })),
		"no secret configured: refuse",
	);
	// Alphanumeric ids are signed lowercase.
	const upper = {
		...good,
		dataId: "ABC123",
		signature: `ts=${ts},v1=${sign(`id:abc123;request-id:req-1;ts:${ts};`)}`,
	};
	assert.ok(await verifyWebhook(upper));
});

test("the payment link: the server's total in pesos, back to the booking, until the hold ends", () => {
	const body = preferenceBody({
		bookingId: "b1",
		code: "WF-1",
		title: "Kayak · sáb 1 feb",
		total: 2000,
		email: "ana@example.com",
		name: "Ana",
		origin: "https://agencia.com",
		payUntil: PAY_UNTIL,
		maxInstallments: 6,
		agencyName: "Una agencia con nombre largo",
	});
	assert.deepEqual(body.items[0], {
		id: "WF-1",
		title: "Kayak · sáb 1 feb",
		quantity: 1,
		unit_price: 2000,
		currency_id: "UYU",
	});
	assert.equal(body.external_reference, "b1");
	assert.equal(
		body.back_urls.success,
		"https://agencia.com/confirmacion?reserva=b1",
	);
	assert.equal(
		body.notification_url,
		"https://agencia.com/api/pagos/mercadopago",
	);
	assert.equal(body.expiration_date_to, PAY_UNTIL);
	assert.equal(body.payment_methods.installments, 6);
	assert.ok(body.statement_descriptor.length <= 22);
});
