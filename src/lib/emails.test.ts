// Run with: pnpm test.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AGENCY } from "../data/agency.ts";
import {
	type BookingMail,
	reminderMail,
	staffMail,
	travellerMail,
	waitlistMail,
} from "./emails.ts";

const ORIGIN = "https://tours.example";
const B: BookingMail = {
	id: "0b0e5a8e-1111-4222-8333-944455556666",
	code: "WF-ZK3F",
	tourTitle: "Colonia y Carmelo",
	date: "2027-01-08",
	endDate: "2027-01-10",
	adults: 2,
	children: 1,
	total: 39200,
	// 13:30 UTC is 10:30 in Montevideo.
	holdUntil: "2027-01-05T13:30:00.000Z",
	name: "Lucía <b>Prueba</b>",
	email: "lucia@example.com",
	phone: "+598 99 000 000",
	meeting: { title: "Terminal Tres Cruces", text: "Bv. Artigas 1825." },
	payment: null,
};

test("received: code, link back, and the hold time in the agency's time zone", () => {
	const m = travellerMail("received", B, AGENCY, ORIGIN);
	assert.equal(m.subject, "Tu reserva WF-ZK3F: falta el pago");
	for (const part of [m.html, m.text]) {
		assert.match(part, /WF-ZK3F/);
		assert.match(part, /hasta las 10:30/);
		assert.match(part, /2 adultos, 1 menor/);
		assert.match(part, /\$ 39\.200/);
	}
	assert.match(
		m.html,
		new RegExp(`href="${ORIGIN}/confirmacion\\?reserva=${B.id}"`),
	);
	assert.match(m.text, new RegExp(`${ORIGIN}/confirmacion\\?reserva=${B.id}`));
	assert.match(m.text, /mis-viajes/);
});

test("a traveller's own text can't inject html", () => {
	const m = travellerMail("received", B, AGENCY, ORIGIN);
	assert.doesNotMatch(m.html, /<b>Prueba/);
	assert.match(m.html, /Hola Lucía,/);
	const s = staffMail("received", B, AGENCY, ORIGIN);
	assert.match(s.html, /Lucía &lt;b&gt;Prueba&lt;\/b&gt;/);
});

test("confirmed: how it was paid, the meeting point and the free-change date", () => {
	const m = travellerMail(
		"confirmed",
		{ ...B, payment: { method: "credit_card", installments: 6 } },
		AGENCY,
		ORIGIN,
	);
	assert.match(m.subject, /^Reserva confirmada: Colonia y Carmelo/);
	assert.match(m.text, /con tarjeta de crédito, en 6 cuotas/);
	assert.match(m.text, /Terminal Tres Cruces/);
	// freeUntilDays before 8 Jan.
	const d = new Date(2027, 0, 8 - AGENCY.policy.freeUntilDays);
	assert.match(m.text, new RegExp(`hasta el \\w+ ${d.getDate()} `));
});

test("cancelled: talks about a refund only if they paid", () => {
	assert.match(
		travellerMail("cancelled", B, AGENCY, ORIGIN).text,
		/lugares quedaron libres/,
	);
	assert.match(
		travellerMail(
			"cancelled",
			{ ...B, payment: { method: "debit_card", installments: 1 } },
			AGENCY,
			ORIGIN,
		).text,
		/reintegro/,
	);
});

test("staff: new booking and payment, with the contact and a link to the panel", () => {
	const n = staffMail("received", B, AGENCY, ORIGIN);
	assert.match(n.subject, /^Nueva reserva WF-ZK3F/);
	assert.match(n.text, /lucia@example\.com · \+598 99 000 000/);
	assert.match(n.text, new RegExp(`${ORIGIN}/admin/reservas`));
	const p = staffMail(
		"confirmed",
		{ ...B, payment: { method: "ticket", installments: 1 } },
		AGENCY,
		ORIGIN,
	);
	assert.match(p.subject, /^Pagada WF-ZK3F/);
	assert.match(p.text, /en efectivo \(Abitab \/ Redpagos\)/);
});

test("staff: paid without seats, with the payment number and what to do", () => {
	const s = staffMail("seatless", B, AGENCY, ORIGIN, "123456789");
	assert.match(s.subject, /^Pago sin lugar WF-ZK3F/);
	for (const part of [s.html, s.text]) {
		assert.match(part, /pago N\.º 123456789/);
		assert.match(part, /devolverle el dinero/);
	}
	assert.match(s.html, /Lucía &lt;b&gt;Prueba&lt;\/b&gt;/);
	assert.match(s.text, new RegExp(`${ORIGIN}/admin/reservas`));
});

test("trip reminder: the date, meeting point and what to bring, escaped", () => {
	const m = reminderMail("trip", B, AGENCY, ORIGIN);
	assert.equal(m.subject, "Nos vemos el vie 8 ene: Colonia y Carmelo");
	for (const part of [m.html, m.text]) {
		assert.match(part, /Terminal Tres Cruces/);
		assert.match(part, /cédula o pasaporte vigente/);
		assert.match(part, /confirmacion\?reserva=0b0e5a8e/);
	}
	assert.doesNotMatch(m.html, /<b>Prueba/);
});

test("coupon reminder: the deadline in the agency's time zone", () => {
	// 02:59 UTC on the 7th is 23:59 on the 6th in Montevideo.
	const m = reminderMail(
		"coupon",
		B,
		AGENCY,
		ORIGIN,
		"2027-01-07T02:59:00.000Z",
	);
	assert.equal(m.subject, "Tu cupón de la reserva WF-ZK3F vence pronto");
	assert.match(m.text, /antes del mié 6 ene a las 23:59/);
});

test("waitlist, one date: links straight to that date", () => {
	const m = waitlistMail(
		{ id: "colonia", title: "Colonia y Carmelo" },
		[{ id: "colonia-3", date: "2027-01-08", endDate: "2027-01-10", spots: 1 }],
		AGENCY,
		ORIGIN,
	);
	assert.equal(m.subject, "Hay lugar en Colonia y Carmelo: vie 8 ene");
	assert.match(m.text, /8 – 10 ene: 1 lugar/);
	assert.match(m.text, /tours\/colonia\?salida=colonia-3#reservar/);
});

test("waitlist, many dates: the first six, and how many there are", () => {
	const dates = Array.from({ length: 8 }, (_, i) => ({
		id: `d${i}`,
		date: `2027-02-${String(i + 1).padStart(2, "0")}`,
		endDate: null,
		spots: 3,
	}));
	const m = waitlistMail(
		{ id: "colonia", title: "Colonia" },
		dates,
		AGENCY,
		ORIGIN,
	);
	assert.equal(m.subject, "Hay lugar en Colonia");
	assert.match(m.text, /Hay 8 fechas con lugar/);
	assert.equal(m.text.match(/: 3 lugares/g)?.length, 6);
	assert.match(m.text, /tours\/colonia#reservar/);
});
