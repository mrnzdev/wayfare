// Sending the booking emails (lib/emails.ts writes them). They go out after the response, and a
// failure is logged, never thrown: an email must not undo or block a booking or a payment.
import { createServerOnlyFn } from "@tanstack/react-start";
import { AGENCY } from "#/data/agency";
import {
	type BookingMail,
	type Mail,
	staffMail,
	type TravellerMail,
	travellerMail,
} from "#/lib/emails";
import { type BookingView, loadBooking } from "./bookings";

export function toMail({
	booking,
	detail,
	departure,
}: BookingView): BookingMail | null {
	const c = booking.contact;
	if (!c) return null;
	return {
		id: booking.id,
		code: booking.code,
		tourTitle: detail.tour.title,
		date: departure.date,
		endDate: departure.endDate ?? null,
		adults: booking.adults,
		children: booking.children,
		total: booking.total,
		holdUntil: booking.holdUntil,
		name: c.name,
		email: c.email,
		phone: c.phone,
		meeting: { title: detail.meeting.title, text: detail.meeting.text },
		payment: booking.payment,
	};
}

/** Each environment can send from its own domain and notify its own staff (staging: a test inbox). */
async function addresses() {
	const { env } = await import("cloudflare:workers");
	return {
		from: env.EMAIL_FROM || AGENCY.email.from,
		staff: env.EMAIL_STAFF || AGENCY.email.staff,
	};
}

export async function send(to: string, mail: Mail) {
	const { env } = await import("cloudflare:workers");
	if (!env.EMAIL) {
		console.warn(`[email] no EMAIL binding; not sent: ${mail.subject}`);
		return;
	}
	try {
		await env.EMAIL.send({
			from: { email: (await addresses()).from, name: AGENCY.name },
			to,
			replyTo: AGENCY.contact.email,
			subject: mail.subject,
			html: mail.html,
			text: mail.text,
		});
	} catch (e) {
		// E_SENDER_DOMAIN_NOT_CONFIGURED until the agency's domain is set up for sending, etc.
		const code = (e as { code?: string }).code ?? "";
		console.error(
			`[email] not sent (${code || (e as Error).message}): ${mail.subject}`,
		);
	}
}

/**
 * Tell the traveller (and, for new bookings and payments, the agency) that a booking changed. Call it
 * only when the change really happened (the UPDATE changed the row), so a repeated webhook doesn't
 * send twice. `staff: false` when staff made the change themselves. Returns at once; the sending
 * finishes after the response.
 */
export const emailBooking = createServerOnlyFn(
	async (
		id: string,
		kind: TravellerMail,
		opts: { staff: boolean } = { staff: true },
	) =>
		later(id, async (b, origin) => {
			const { staff } = await addresses();
			const sends = [send(b.email, travellerMail(kind, b, AGENCY, origin))];
			if (kind !== "cancelled" && opts.staff && staff)
				sends.push(send(staff, staffMail(kind, b, AGENCY, origin)));
			await Promise.all(sends);
		}),
);

/** Tell the agency a traveller paid after their seats were taken (the traveller sees it on their page). */
export const emailSeatless = createServerOnlyFn(
	async (id: string, paymentId: string) =>
		later(id, async (b, origin) => {
			const { staff } = await addresses();
			if (!staff)
				throw new Error(
					`paid ${paymentId} without seats; no staff email to tell`,
				);
			await send(staff, staffMail("seatless", b, AGENCY, origin, paymentId));
		}),
);

/** Run a booking's email work after the response; failures are logged, never thrown. */
async function later(
	id: string,
	work: (b: BookingMail, origin: string) => Promise<void>,
) {
	const fail = (e: unknown) =>
		console.error(`[email] booking ${id}: ${(e as Error).message}`);
	try {
		const { getRequest } = await import("@tanstack/react-start/server");
		const origin = new URL(getRequest().url).origin;
		const { waitUntil } = await import("cloudflare:workers");
		waitUntil(
			(async () => {
				const view = await loadBooking(id);
				const b = view && toMail(view);
				if (b) await work(b, origin);
			})().catch(fail),
		);
	} catch (e) {
		fail(e);
	}
}
