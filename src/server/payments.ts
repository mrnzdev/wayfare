// Mercado Pago from the server: payment links, reading payments, applying them to bookings. The
// agency's token never leaves the server, and a payment's effect is always decided from Mercado
// Pago's own record of it (lib/payments.ts), never from what a browser or a webhook body says.
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { cap, formatDate } from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import { isSameOrigin } from "#/lib/access";
import {
	type MpPayment,
	paymentStatements,
	preferenceBody,
} from "#/lib/payments";
import type { BookingView } from "./bookings";
import { db } from "./catalog";
import { emailBooking, emailSeatless } from "./email";

const MP = "https://api.mercadopago.com";
const env = createServerOnlyFn(
	async () => (await import("cloudflare:workers")).env,
);

/**
 * Apply a payment, as read from Mercado Pago, to its booking. Safe to repeat: the emails go out
 * only when the booking actually changes (paid, or refunded), or, for a payment that came after the
 * seats were taken, the first time it's seen approved.
 */
export const applyPayment = createServerOnlyFn(async (p: MpPayment) => {
	const DB = await db();
	const before = await DB.prepare(
		"SELECT status FROM payments WHERE agency_id = ? AND id = ?",
	)
		.bind(AGENCY.id, String(p.id))
		.first<{ status: string }>();
	const statements = paymentStatements(p, AGENCY.id, new Date().toISOString());
	const results = await DB.batch(
		statements.map((s) => DB.prepare(s.sql).bind(...s.args)),
	);
	// The second statement, when there is one, is the booking's own update.
	if (results[1]?.meta.changes === 1 && p.external_reference) {
		if (p.status === "approved")
			await emailBooking(p.external_reference, "confirmed");
		else if (p.status === "refunded" || p.status === "charged_back")
			await emailBooking(p.external_reference, "cancelled");
		return;
	}
	// Approved but the booking didn't confirm: it was paid after its seats went to someone else.
	// ponytail: a webhook and the return page applying it at the same instant could both alert.
	if (
		p.status === "approved" &&
		before?.status !== "approved" &&
		p.external_reference
	) {
		const b = await DB.prepare(
			"SELECT status FROM bookings WHERE agency_id = ? AND id = ?",
		)
			.bind(AGENCY.id, p.external_reference)
			.first<{ status: string }>();
		if (b?.status === "held" || b?.status === "received")
			await emailSeatless(p.external_reference, String(p.id));
	}
});

/** A payment as Mercado Pago has it (with the agency's token), or null if it isn't there. */
export const fetchPayment = createServerOnlyFn(
	async (id: string): Promise<MpPayment | null> => {
		const { MP_ACCESS_TOKEN } = await env();
		if (!MP_ACCESS_TOKEN || !/^\d{1,20}$/.test(id)) return null;
		const r = await fetch(`${MP}/v1/payments/${id}`, {
			headers: { Authorization: `Bearer ${MP_ACCESS_TOKEN}` },
		});
		if (r.status === 404) return null;
		if (!r.ok) throw new Error(`Mercado Pago: HTTP ${r.status}`);
		return (await r.json()) as MpPayment;
	},
);

/**
 * Where to send the traveller to pay a booking waiting for payment: Mercado Pago's checkout, or, on
 * the local dev server without credentials, a simulated one that runs the same payment code.
 */
export const paymentLink = createServerOnlyFn(
	async (view: BookingView, payUntil: string) => {
		const { MP_ACCESS_TOKEN } = await env();
		if (!MP_ACCESS_TOKEN) {
			if (import.meta.env.DEV)
				return `/pago-simulado?reserva=${view.booking.id}`;
			throw new Error(
				"Los pagos todavía no están configurados. Escribinos y lo resolvemos.",
			);
		}
		const { getRequest } = await import("@tanstack/react-start/server");
		const { booking, detail, departure } = view;
		const body = preferenceBody({
			bookingId: booking.id,
			code: booking.code,
			title: `${detail.tour.title} · ${cap(formatDate(departure.date))}`,
			total: booking.total,
			email: booking.contact?.email ?? "",
			name: booking.contact?.name ?? "",
			origin: new URL(getRequest().url).origin,
			// Mercado Pago's dates carry an offset ("…000-03:00"), not "Z".
			payUntil: payUntil.replace("Z", "+00:00"),
			maxInstallments: AGENCY.policy.installments,
			agencyName: AGENCY.name,
		});
		const r = await fetch(`${MP}/checkout/preferences`, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${MP_ACCESS_TOKEN}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify(body),
		});
		if (!r.ok)
			throw new Error(
				"No pudimos abrir Mercado Pago. Probá de nuevo en un momento.",
			);
		const pref = (await r.json()) as {
			init_point: string;
			sandbox_init_point?: string;
		};
		// Test credentials pay in Mercado Pago's sandbox.
		return MP_ACCESS_TOKEN.startsWith("TEST-") && pref.sandbox_init_point
			? pref.sandbox_init_point
			: pref.init_point;
	},
);

/**
 * Back from Mercado Pago with ?payment_id=…: read that payment and apply it now, instead of waiting
 * for the webhook. Only if Mercado Pago says it belongs to this booking.
 */
export const syncPayment = createServerFn()
	.validator((raw: unknown) => {
		const o = (raw ?? {}) as { id?: unknown; paymentId?: unknown };
		return {
			id: String(o.id ?? "").slice(0, 36),
			paymentId: String(o.paymentId ?? "").slice(0, 20),
		};
	})
	.handler(async ({ data }) => {
		const p = await fetchPayment(data.paymentId).catch(() => null);
		if (p && p.external_reference === data.id) await applyPayment(p);
	});

/**
 * Local dev without Mercado Pago credentials only: pretend to be Mercado Pago and apply a payment
 * through the same code a real one goes through.
 */
export const simulatePayment = createServerFn({ method: "POST" })
	.validator((raw: unknown) => {
		const o = (raw ?? {}) as { id?: unknown; outcome?: unknown };
		const outcome = ["approved", "cash", "rejected"].includes(String(o.outcome))
			? (String(o.outcome) as "approved" | "cash" | "rejected")
			: "rejected";
		return { id: String(o.id ?? "").slice(0, 36), outcome };
	})
	.handler(async ({ data }) => {
		const { MP_ACCESS_TOKEN } = await env();
		if (!import.meta.env.DEV || MP_ACCESS_TOKEN)
			throw new Error(
				"Solo para probar en el servidor local, sin Mercado Pago.",
			);
		const { getRequest } = await import("@tanstack/react-start/server");
		if (!isSameOrigin(getRequest())) throw new Error("Pedido rechazado.");
		const DB = await db();
		const b = await DB.prepare(
			"SELECT total FROM bookings WHERE agency_id = ? AND id = ?",
		)
			.bind(AGENCY.id, data.id)
			.first<{ total: number }>();
		if (!b) throw new Error("Reserva desconocida.");
		await applyPayment({
			id: Date.now(),
			status: data.outcome === "cash" ? "pending" : data.outcome,
			external_reference: data.id,
			transaction_amount: b.total,
			currency_id: "UYU",
			payment_type_id: data.outcome === "cash" ? "ticket" : "credit_card",
			installments: data.outcome === "cash" ? 1 : AGENCY.policy.installments,
			date_of_expiration:
				data.outcome === "cash"
					? new Date(Date.now() + 3 * 24 * 3600_000).toISOString()
					: null,
		});
	});
