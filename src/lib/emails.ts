// Booking emails: what they say, as plain data in and { subject, html, text } out (server/email.ts
// sends them). Every email has a text version, and every value from a traveller is escaped.
import {
	cap,
	formatDate,
	formatMoney,
	formatRange,
	plural,
} from "../components/wayfare/lib.ts";
import { type Agency, PACKING } from "../data/agency.ts";

/** A booking as the emails need it. */
export type BookingMail = {
	id: string;
	code: string;
	tourTitle: string;
	date: string;
	endDate: string | null;
	adults: number;
	children: number;
	total: number;
	/** Waiting for payment: when the seats go back (ISO). */
	holdUntil: string | null;
	name: string;
	email: string;
	phone: string;
	meeting: { title: string; text: string };
	/** Once paid. */
	payment: { method: string; installments: number } | null;
};

export type Mail = { subject: string; html: string; text: string };
export type TravellerMail = "received" | "confirmed" | "cancelled";

const esc = (s: string) =>
	s.replace(
		/[&<>"']/g,
		(c) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				c
			] as string,
	);

const PAID_WITH: Record<string, string> = {
	credit_card: "con tarjeta de crédito",
	debit_card: "con tarjeta de débito",
	prepaid_card: "con tarjeta prepaga",
	account_money: "con saldo de Mercado Pago",
	ticket: "en efectivo (Abitab / Redpagos)",
	manual: "directamente con la agencia",
};

function facts(b: BookingMail) {
	const travellers = [
		plural(b.adults, "adulto", "adultos"),
		b.children ? plural(b.children, "menor", "menores") : "",
	]
		.filter(Boolean)
		.join(", ");
	return [
		["Código", b.code],
		["Tour", b.tourTitle],
		[
			"Fecha",
			b.endDate && b.endDate !== b.date
				? cap(formatRange(b.date, b.endDate))
				: cap(formatDate(b.date)),
		],
		["Viajeros", travellers],
		["Total", formatMoney(b.total)],
	] as const;
}

/** One email in the agency's name: a heading, paragraphs, the booking's facts and one button. */
function layout(
	agency: Agency,
	p: {
		heading: string;
		paragraphs: string[];
		facts: readonly (readonly [string, string])[];
		button?: { label: string; href: string };
		footer: string;
	},
): Pick<Mail, "html" | "text"> {
	const rows = p.facts
		.map(
			([k, v]) =>
				`<tr><td style="padding:6px 16px 6px 0;color:#6b645b;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0;font-weight:600">${esc(v)}</td></tr>`,
		)
		.join("");
	const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f4f0e8;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#1d1a16">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="margin:0 0 24px;font-weight:700;font-size:18px">${esc(agency.name)}</p>
<div style="background:#fff;border-radius:16px;padding:28px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${esc(p.heading)}</h1>
${p.paragraphs.map((x) => `<p style="margin:0 0 14px;line-height:1.55">${esc(x)}</p>`).join("\n")}
<table role="presentation" style="border-collapse:collapse;margin:8px 0 20px;font-size:15px">${rows}</table>
${p.button ? `<a href="${esc(p.button.href)}" style="display:inline-block;background:#1d1a16;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:999px">${esc(p.button.label)}</a>` : ""}
</div>
<p style="margin:20px 4px 0;font-size:13px;line-height:1.5;color:#6b645b">${esc(p.footer)}</p>
</div></body></html>`;
	const text = [
		p.heading,
		"",
		...p.paragraphs.flatMap((x) => [x, ""]),
		...p.facts.map(([k, v]) => `${k}: ${v}`),
		...(p.button ? ["", `${p.button.label}: ${p.button.href}`] : []),
		"",
		"—",
		p.footer,
	].join("\n");
	return { html, text };
}

/** "Respondé este email o escribinos por WhatsApp…": how to reach the agency, under every email. */
const footer = (agency: Agency) =>
	`${agency.name} · Respondé este email${agency.contact.whatsapp ? ` o escribinos por WhatsApp al ${agency.contact.whatsapp}` : ""}.`;

/** What the traveller gets: booking sent (waiting for payment), paid, or cancelled. */
export function travellerMail(
	kind: TravellerMail,
	b: BookingMail,
	agency: Agency,
	origin: string,
): Mail {
	const first = b.name.trim().split(/\s+/)[0] || "";
	const hello = first ? `Hola ${first},` : "Hola,";
	const page = `${origin}/confirmacion?reserva=${b.id}`;
	const time = new Intl.DateTimeFormat("es-UY", {
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
		timeZone: agency.timeZone,
	});
	const keep = `Guardá este email: con el código ${b.code} y tu email ves tu reserva desde cualquier dispositivo, en ${origin}/mis-viajes.`;
	if (kind === "received")
		return {
			subject: `Tu reserva ${b.code}: falta el pago`,
			...layout(agency, {
				heading: `${hello} recibimos tu reserva`,
				paragraphs: [
					b.holdUntil
						? `Te guardamos los lugares hasta las ${time.format(new Date(b.holdUntil))}. Para confirmarla, completá el pago con Mercado Pago.`
						: "Para confirmarla, completá el pago con Mercado Pago.",
					"Si ya pagaste, en un momento te llega la confirmación.",
					keep,
				],
				facts: facts(b),
				button: { label: "Ver y pagar mi reserva", href: page },
				footer: footer(agency),
			}),
		};
	if (kind === "confirmed") {
		const how = b.payment ? PAID_WITH[b.payment.method] : undefined;
		const [y, m, d] = b.date.split("-").map(Number);
		const free = new Date(y, m - 1, d - agency.policy.freeUntilDays);
		const freeIso = `${free.getFullYear()}-${String(free.getMonth() + 1).padStart(2, "0")}-${String(free.getDate()).padStart(2, "0")}`;
		return {
			subject: `Reserva confirmada: ${b.tourTitle}, ${formatDate(b.date)}`,
			...layout(agency, {
				heading: `${hello} ¡tu lugar está confirmado!`,
				paragraphs: [
					`Recibimos tu pago${how ? ` ${how}` : ""}${b.payment && b.payment.installments > 1 ? `, en ${b.payment.installments} cuotas` : ""}.`,
					`Punto de encuentro: ${b.meeting.title}. ${b.meeting.text}`,
					`Podés cambiar la fecha sin costo hasta el ${formatDate(freeIso)}.`,
					keep,
				],
				facts: facts(b),
				button: { label: "Ver mi reserva", href: page },
				footer: footer(agency),
			}),
		};
	}
	return {
		subject: `Reserva ${b.code} cancelada`,
		...layout(agency, {
			heading: `${hello} tu reserva está cancelada`,
			paragraphs: [
				b.payment
					? "Si pagaste, el reintegro se hace por el mismo medio de pago; puede tardar unos días en verse."
					: "Los lugares quedaron libres.",
				"Si es un error o querés otra fecha, respondé este email y lo resolvemos.",
			],
			facts: facts(b),
			footer: footer(agency),
		}),
	};
}

/**
 * The daily reminders: the trip two days before (meeting point, what to bring), or a cash coupon
 * about to expire (`couponExpires`, ISO).
 */
export function reminderMail(
	kind: "trip" | "coupon",
	b: BookingMail,
	agency: Agency,
	origin: string,
	couponExpires = "",
): Mail {
	const first = b.name.trim().split(/\s+/)[0] || "";
	const hello = first ? `Hola ${first},` : "Hola,";
	const page = `${origin}/confirmacion?reserva=${b.id}`;
	if (kind === "trip")
		return {
			subject: `Nos vemos el ${formatDate(b.date)}: ${b.tourTitle}`,
			...layout(agency, {
				heading: `${hello} ¡nos vemos el ${formatDate(b.date)}!`,
				paragraphs: [
					`Punto de encuentro: ${b.meeting.title}. ${b.meeting.text}`,
					`Qué llevar: ${PACKING.join(", ").toLowerCase()}.`,
					"Si te surge algo a último momento, avisanos cuanto antes.",
				],
				facts: facts(b),
				button: { label: "Ver mi reserva", href: page },
				footer: footer(agency),
			}),
		};
	// The deadline as the site says dates ("mié 6 ene"), in the agency's time zone.
	const at = new Date(couponExpires);
	const day = at.toLocaleDateString("sv", { timeZone: agency.timeZone });
	const hour = at.toLocaleTimeString("es-UY", {
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
		timeZone: agency.timeZone,
	});
	const when = `${formatDate(day)} a las ${hour}`;
	return {
		subject: `Tu cupón de la reserva ${b.code} vence pronto`,
		...layout(agency, {
			heading: `${hello} falta pagar tu cupón`,
			paragraphs: [
				`Pagalo en Abitab o Redpagos antes del ${when}. Si vence, los lugares se liberan para otras personas.`,
				"Si ya lo pagaste, ignorá este email: en un rato te llega la confirmación.",
			],
			facts: facts(b),
			button: { label: "Ver mi cupón", href: page },
			footer: footer(agency),
		}),
	};
}

/** A date with room, for someone on the tour's waitlist. */
export type OpenDate = {
	id: string;
	date: string;
	endDate: string | null;
	spots: number;
};

/** For someone on a tour's waitlist: dates with room they hadn't heard about, soonest first. */
export function waitlistMail(
	tour: { id: string; title: string },
	dates: OpenDate[],
	agency: Agency,
	origin: string,
): Mail {
	const shown = dates.slice(0, 6);
	const when = (d: OpenDate) =>
		d.endDate && d.endDate !== d.date
			? cap(formatRange(d.date, d.endDate))
			: cap(formatDate(d.date));
	const one = dates.length === 1;
	return {
		subject: one
			? `Hay lugar en ${tour.title}: ${formatDate(dates[0].date)}`
			: `Hay lugar en ${tour.title}`,
		...layout(agency, {
			heading: one
				? `Hay lugar en ${tour.title}`
				: `Se abrieron fechas en ${tour.title}`,
			paragraphs: [
				"Nos pediste que te avisáramos. Los lugares no se guardan: se reservan en orden de llegada.",
				...(dates.length > shown.length
					? [`Hay ${dates.length} fechas con lugar; estas son las primeras.`]
					: []),
				"Si ya no te interesa, respondé este email y te sacamos de la lista.",
			],
			facts: shown.map(
				(d) => [when(d), plural(d.spots, "lugar", "lugares")] as const,
			),
			button: {
				label: one ? "Reservar esta fecha" : "Ver las fechas",
				href: `${origin}/tours/${tour.id}${one ? `?salida=${dates[0].id}` : ""}#reservar`,
			},
			footer: footer(agency),
		}),
	};
}

/** What the agency's staff get: a new booking (waiting for payment) or a payment. */
export function staffMail(
	kind: "received" | "confirmed" | "seatless",
	b: BookingMail,
	agency: Agency,
	origin: string,
	/** Mercado Pago's payment number, for "seatless" (to find it and refund it). */
	paymentId = "",
): Mail {
	if (kind === "seatless")
		return {
			subject: `Pago sin lugar ${b.code}: ${b.tourTitle}, ${formatDate(b.date)}`,
			...layout(agency, {
				heading: `${b.code} pagó, pero ya no había lugar`,
				paragraphs: [
					`${b.name} pagó ${formatMoney(b.total)} con Mercado Pago${paymentId ? ` (pago N.º ${paymentId})` : ""} después de que venció el tiempo para pagar, y para entonces los lugares de esta salida ya estaban ocupados. La reserva no quedó confirmada.`,
					"Escribile para ofrecerle otra fecha o devolverle el dinero desde Mercado Pago. Si se lo devolvés, cancelá la reserva en el panel. En su página ya le avisamos que recibimos el pago y que lo vas a contactar.",
					`Contacto: ${b.email}${b.phone ? ` · ${b.phone}` : ""}`,
				],
				facts: facts(b),
				button: {
					label: "Abrir en el panel",
					href: `${origin}/admin/reservas`,
				},
				footer: `Aviso automático de ${agency.domain}.`,
			}),
		};
	const paid = kind === "confirmed";
	const how = b.payment ? PAID_WITH[b.payment.method] : undefined;
	return {
		subject: `${paid ? "Pagada" : "Nueva reserva"} ${b.code}: ${b.tourTitle}, ${formatDate(b.date)}`,
		...layout(agency, {
			heading: paid
				? `${b.code} está pagada`
				: `Nueva reserva ${b.code}, esperando el pago`,
			paragraphs: [
				paid
					? `Pagó ${b.name}${how ? ` ${how}` : ""}${b.payment && b.payment.installments > 1 ? `, en ${b.payment.installments} cuotas` : ""}.`
					: `${b.name} completó sus datos y está yendo a pagar. Si no paga a tiempo, los lugares se liberan solos.`,
				`Contacto: ${b.email}${b.phone ? ` · ${b.phone}` : ""}`,
			],
			facts: facts(b),
			button: { label: "Abrir en el panel", href: `${origin}/admin/reservas` },
			footer: `Aviso automático de ${agency.domain}.`,
		}),
	};
}
