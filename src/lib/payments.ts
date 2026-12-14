// Paying with Mercado Pago (Checkout Pro): the payment link we ask for, how a webhook is proven to
// come from Mercado Pago, and what a payment does to its booking. Pure (no D1, no fetch): the server
// calls Mercado Pago and runs these statements; payments.test.ts runs them on SQLite.
// https://www.mercadopago.com.uy/developers/es/reference/online-payments/checkout-pro-preferences/create-preference/post
// https://www.mercadopago.com.mx/developers/en/docs/checkout-pro-preferences/optional-notifications

import { booked } from "./bookings.ts";

/** The part of a Mercado Pago payment (GET /v1/payments/:id) this site uses. */
export type MpPayment = {
	id: number | string;
	status: string;
	/** Our booking id (we set it on the payment link). */
	external_reference: string | null;
	transaction_amount: number;
	currency_id: string;
	payment_type_id?: string;
	installments?: number;
	/** Cash coupons (Abitab, Redpagos): until when it can be paid. */
	date_of_expiration?: string | null;
};

/** The payment link's body. Amounts in pesos, the only currency the site sells in. */
export function preferenceBody(p: {
	bookingId: string;
	code: string;
	title: string;
	total: number;
	email: string;
	name: string;
	/** The site's origin (https://…), for the return and notification addresses. */
	origin: string;
	/** Until when it can be paid: the booking's hold. */
	payUntil: string;
	maxInstallments: number;
	agencyName: string;
}) {
	const back = `${p.origin}/confirmacion?reserva=${p.bookingId}`;
	return {
		items: [
			{
				id: p.code,
				title: p.title.slice(0, 250),
				quantity: 1,
				unit_price: p.total,
				currency_id: "UYU",
			},
		],
		payer: { email: p.email, name: p.name },
		external_reference: p.bookingId,
		back_urls: { success: back, pending: back, failure: back },
		auto_return: "approved",
		notification_url: `${p.origin}/api/pagos/mercadopago`,
		payment_methods: { installments: p.maxInstallments },
		// Card statements show this (Mercado Pago allows up to 22 characters).
		statement_descriptor: p.agencyName.slice(0, 22),
		expires: true,
		expiration_date_to: p.payUntil,
	};
}

const hex = (buf: ArrayBuffer) =>
	[...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

/**
 * Whether a webhook really comes from Mercado Pago: x-signature is "ts=…,v1=…", where v1 is
 * HMAC-SHA256 (hex) of "id:<data.id>;request-id:<x-request-id>;ts:<ts>;" with the webhook secret.
 * Compared in constant time. A replay does no harm: the payment is then read from Mercado Pago anyway.
 */
export async function verifyWebhook(p: {
	signature: string | null;
	requestId: string | null;
	dataId: string | null;
	secret: string;
}) {
	if (!p.signature || !p.secret) return false;
	const parts = Object.fromEntries(
		p.signature.split(",").map((kv) => {
			const [k, ...v] = kv.split("=");
			return [k.trim(), v.join("=").trim()];
		}),
	);
	const { ts, v1 } = parts;
	if (!ts || !v1) return false;
	// Alphanumeric ids go lowercase in the manifest; missing values leave their pair out.
	const manifest = [
		p.dataId ? `id:${p.dataId.toLowerCase()};` : "",
		p.requestId ? `request-id:${p.requestId};` : "",
		`ts:${ts};`,
	].join("");
	const key = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(p.secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const mac = hex(
		await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest)),
	);
	if (mac.length !== v1.length) return false;
	let diff = 0;
	for (let i = 0; i < mac.length; i++)
		diff |= mac.charCodeAt(i) ^ v1.charCodeAt(i);
	return diff === 0;
}

/**
 * What a payment does, as statements to run together (one batch). Always records the payment. Then:
 * - approved, in pesos, for at least the total: the booking is paid (confirmed) and keeps its seats,
 *   as long as it still has them: within its hold, or, once the hold ran out, if they're still free.
 *   Paid after the seats went to someone else, the payment is recorded and the booking stays as is.
 * - pending with a cash coupon, while the booking still holds its seats: they stay held until the
 *   coupon expires, so whoever is on their way to Abitab doesn't lose them.
 * - refunded or charged back: a paid booking becomes cancelled (its seats free up).
 * - anything else (rejected, cancelled before paying…): nothing; the hold runs out on its own.
 * Running it twice changes nothing more: safe for Mercado Pago's retries.
 */
export function paymentStatements(p: MpPayment, agencyId: string, now: string) {
	const id = String(p.id);
	const booking = p.external_reference ?? "";
	const amount = Math.round(p.transaction_amount);
	const out: { sql: string; args: unknown[] }[] = [
		{
			sql: `INSERT INTO payments (agency_id, id, booking_id, status, amount, currency, method, installments, expires, updated_at)
				SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10
				WHERE EXISTS (SELECT 1 FROM bookings WHERE agency_id = ?1 AND id = ?3)
				ON CONFLICT (agency_id, id) DO UPDATE SET status = ?4, amount = ?5, method = ?7,
					installments = ?8, expires = ?9, updated_at = ?10`,
			args: [
				agencyId,
				id,
				booking,
				p.status,
				amount,
				p.currency_id,
				p.payment_type_id ?? null,
				p.installments ?? null,
				p.date_of_expiration ?? null,
				now,
			],
		},
	];
	if (p.status === "approved" && p.currency_id === "UYU")
		out.push({
			sql: `UPDATE bookings SET status = 'confirmed', paid_at = ?4, hold_until = NULL, updated_at = ?4,
				payment = json_object('method', ?5, 'installments', ?6)
				WHERE agency_id = ?1 AND id = ?2 AND status IN ('held', 'received') AND total <= ?3
				AND (hold_until > ?4 OR EXISTS (
					SELECT 1 FROM departures d WHERE d.agency_id = ?1 AND d.id = bookings.departure_id
						AND d.capacity - ${booked("?4", " AND b.id != bookings.id")} >= bookings.adults + bookings.children
				))`,
			args: [
				agencyId,
				booking,
				amount,
				now,
				p.payment_type_id ?? "",
				p.installments ?? 1,
			],
		});
	else if (
		(p.status === "pending" || p.status === "in_process") &&
		p.date_of_expiration
	)
		out.push({
			sql: `UPDATE bookings SET status = 'received', hold_until = max(hold_until, ?3), updated_at = ?4
				WHERE agency_id = ?1 AND id = ?2 AND status IN ('held', 'received') AND hold_until > ?4`,
			args: [
				agencyId,
				booking,
				new Date(p.date_of_expiration).toISOString(),
				now,
			],
		});
	else if (p.status === "refunded" || p.status === "charged_back")
		out.push({
			sql: `UPDATE bookings SET status = 'cancelled', updated_at = ?3
				WHERE agency_id = ?1 AND id = ?2 AND status = 'confirmed'`,
			args: [agencyId, booking, now],
		});
	return out;
}
