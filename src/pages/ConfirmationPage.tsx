import { useRouter } from "@tanstack/react-router";
import {
	ArrowRight,
	CalendarPlus,
	Check,
	CreditCard,
	Info,
	MapPin,
	MessageCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
	Aside,
	H1,
	H3,
	H4,
	IconTile,
	Lead,
	Split,
	Stack,
} from "#/components/page";
import { Page } from "#/components/site";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Spinner } from "#/components/ui/spinner";
import {
	ButtonLink,
	cap,
	dateToIso,
	formatDate,
	formatMoney,
	Includes,
	mapsHref,
	plural,
	TicketStub,
	WhatsAppButton,
} from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import { remember, TRIPS } from "#/lib/stored";
import { type BookingView, startPayment } from "#/server/bookings";

/**
 * /confirmacion?reserva=<id>: the booking's private id, nothing personal in the URL. Mercado Pago
 * comes back with its payment's id (?payment_id=…), which the page reads to update right away.
 */
export type ConfirmationSearch = { reserva: string; payment_id?: string };

// The ticket's badge for each state of the booking.
const STATUS = {
	received: { label: "Falta el pago", tone: "outline" },
	confirmed: { label: "Pagada", tone: "lagoon" },
	cancelled: { label: "Cancelada", tone: "destructive" },
} as const;

/** "Pagar $ 1.040": to Mercado Pago again (refused if the time ran out and the seats are gone). */
function PayNow({
	id,
	total,
	tourId,
}: {
	id: string;
	total: number;
	tourId: string;
}) {
	const [busy, setBusy] = useState(false);
	const [gone, setGone] = useState(false);
	async function pay() {
		setBusy(true);
		const r = await startPayment({ data: { id } }).catch((e: Error) => {
			toast.error(
				e.message || "No pudimos abrir Mercado Pago. Probá de nuevo.",
			);
			return null;
		});
		setBusy(false);
		if (r?.ok) window.location.assign(r.payUrl);
		else if (r) setGone(true);
	}
	if (gone)
		return (
			<p role="alert" className="font-semibold text-brand-text">
				Esos lugares ya no están libres.{" "}
				<a
					className="underline underline-offset-3"
					href={`/tours/${tourId}#reservar`}
				>
					Elegí otra fecha
				</a>
				.
			</p>
		);
	return (
		<Button
			size="lg"
			onClick={pay}
			aria-busy={busy || undefined}
			aria-disabled={busy || undefined}
		>
			{busy ? <Spinner data-icon="inline-start" /> : null}
			Pagar {formatMoney(total)}
			{busy ? null : <ArrowRight data-icon="inline-end" />}
		</Button>
	);
}

/** Back from Mercado Pago before its notice arrived: look again every few seconds, for a minute. */
function useRecheck(active: boolean) {
	const router = useRouter();
	useEffect(() => {
		if (!active) return;
		let n = 0;
		const t = setInterval(() => {
			if (++n > 15) clearInterval(t);
			else router.invalidate();
		}, 4000);
		return () => clearInterval(t);
	}, [active, router]);
}

// How Mercado Pago says it was paid, in words.
const PAID_WITH: Record<string, string> = {
	credit_card: "Con tarjeta de crédito",
	debit_card: "Con tarjeta de débito",
	prepaid_card: "Con tarjeta prepaga",
	account_money: "Con saldo de Mercado Pago",
	ticket: "En efectivo (Abitab / Redpagos)",
	manual: "Directamente con la agencia",
};

// Three-letter codes for the ticket, like an airport code.
const CODES: Record<string, string> = {
	Colonia: "COL",
	Rocha: "ROC",
	Canelones: "CAN",
	Maldonado: "PDE",
	"Treinta y Tres": "TYT",
	Montevideo: "MVD",
	Salto: "STY",
	Tacuarembó: "TAW",
	Rivera: "RVY",
	Lavalleja: "MIN",
};

// A calendar file for the trip (all-day event), so "Agregar al calendario" works with any calendar app.
// Built only from booking data (no clock), so the server and browser render the same link.
function icsHref(p: {
	code: string;
	title: string;
	start: string;
	end?: string;
	location: string;
}) {
	const day = (iso: string, add = 0) => {
		const [y, m, d] = iso.split("-").map(Number);
		const dt = new Date(Date.UTC(y, m - 1, d + add));
		return dt.toISOString().slice(0, 10).replace(/-/g, "");
	};
	const ics = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		`PRODID:-//${AGENCY.name}//ES`,
		"BEGIN:VEVENT",
		`UID:${p.code}@${AGENCY.domain}`,
		`DTSTAMP:${day(p.start)}T000000Z`,
		`DTSTART;VALUE=DATE:${day(p.start)}`,
		`DTEND;VALUE=DATE:${day(p.end || p.start, 1)}`,
		`SUMMARY:${p.title} (${p.code})`,
		`LOCATION:${p.location}`,
		"END:VEVENT",
		"END:VCALENDAR",
	].join("\r\n");
	return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

export default function ConfirmationPage({
	view,
	returning,
}: {
	view: BookingView;
	/** Just back from Mercado Pago. */
	returning: boolean;
}) {
	const { detail, departure: dep, booking } = view;
	// Waiting for payment, and whether its time to pay is still on (decided in the browser after it
	// mounts, so the server's clock can't disagree with the first render).
	const [now, setNow] = useState<number | null>(null);
	useEffect(() => setNow(Date.now()), []);
	// Opened from a link or another device: "Mis viajes" here lists it from now on.
	useEffect(() => remember(TRIPS, booking.id), [booking.id]);
	const waiting = booking.status === "received";
	const expired =
		waiting &&
		now !== null &&
		new Date(booking.holdUntil ?? 0).getTime() <= now;
	const checking =
		waiting && returning && !booking.coupon && !booking.paidWithoutSeats;
	useRecheck(checking);
	const t = detail.tour;
	const { total, code } = booking;
	const status = booking.paidWithoutSeats
		? ({ label: "Pago recibido", tone: "outline" } as const)
		: STATUS[booking.status === "held" ? "received" : booking.status];
	const firstName = booking.contact?.name.split(/\s+/)[0];
	const pay = booking.payment;
	const travellers = [
		plural(booking.adults, "adulto", "adultos"),
		booking.children ? plural(booking.children, "menor", "menores") : "",
	]
		.filter(Boolean)
		.join(", ");
	// Same format as everywhere else on the site ("jue 24 dic"), not 24/12/2026.
	const [y, m, d] = dep.date.split("-").map(Number);
	const deadlineIso = dateToIso(
		new Date(y, m - 1, d - AGENCY.policy.freeUntilDays),
	);
	const deadline = formatDate(deadlineIso);
	// Close to the trip the free cancellation is over: say so instead of a date already gone.
	const freeCancel = now === null || dateToIso(new Date(now)) <= deadlineIso;
	const confirmed = booking.status === "confirmed";
	const steps = [
		...(pay
			? [
					{
						icon: <CreditCard className="size-6" />,
						title: `Pagaste ${formatMoney(total)}`,
						text: `${PAID_WITH[pay.method] ?? "Con Mercado Pago"}${pay.installments > 1 ? `, en ${pay.installments} cuotas` : ""}. Si tenés dudas, mencioná tu código ${code}.`,
					},
				]
			: []),
		{
			icon: <MessageCircle className="size-6" />,
			title: "48 h antes te escribimos",
			text: "Por WhatsApp, con el nombre de tu guía y el pronóstico del tiempo.",
		},
		{
			icon: <MapPin className="size-6" />,
			title: `${cap(formatDate(dep.date))} · ${detail.meeting.title}`,
			text: (
				<>
					Llegá 15 minutos antes.{" "}
					<a
						className="rounded-sm font-semibold text-foreground underline decoration-line-strong underline-offset-3"
						href={mapsHref(detail.meeting.map)}
						target="_blank"
						rel="noopener noreferrer"
					>
						Abrir en el mapa
					</a>
				</>
			),
		},
	];
	return (
		<Page current="">
			<div className="container-page">
				<Split>
					<Stack>
						<div className="flex flex-col items-start gap-4" role="status">
							{booking.status === "cancelled" ? (
								<>
									<H1>Esta reserva está cancelada</H1>
									<Lead>
										Si es un error o querés otra fecha, escribinos y lo
										resolvemos.
									</Lead>
								</>
							) : booking.status === "confirmed" ? (
								<>
									{/* The payoff of the booking: the check pops in, then the words follow. */}
									<IconTile ok className="motion-enter [--enter-scale:0.9]">
										<Check className="size-6" strokeWidth={2.5} />
									</IconTile>
									<H1 className="motion-enter [--enter-delay:60ms] [--enter-y:8px]">
										¡Listo{firstName ? `, ${firstName}` : ""}! Nos vemos en{" "}
										{t.place}.
									</H1>
									<Lead className="motion-enter [--enter-delay:120ms] [--enter-y:8px]">
										Tu reserva está paga y confirmada.
									</Lead>
								</>
							) : booking.paidWithoutSeats ? (
								<>
									<H1>Recibimos tu pago, pero ya no quedaba lugar</H1>
									<Lead>
										Pagaste cuando el tiempo para pagar ya había terminado, y
										los lugares de esta salida se ocuparon. La agencia ya está
										avisada y te va a escribir para ofrecerte otra fecha o
										devolverte el dinero. No hace falta que pagues de nuevo.
									</Lead>
								</>
							) : checking ? (
								<>
									<H1>Estamos confirmando tu pago…</H1>
									<Lead>
										Mercado Pago nos avisa en unos segundos. No hace falta que
										hagas nada: esta página se actualiza sola.
									</Lead>
								</>
							) : booking.coupon ? (
								<>
									<H1>Falta pagar el cupón</H1>
									<Lead>
										Pagalo en Abitab o Redpagos antes del{" "}
										{formatDate(booking.coupon.expires.slice(0, 10))}. Hasta
										entonces tus lugares quedan guardados; cuando se acredite,
										la reserva queda confirmada.
									</Lead>
								</>
							) : (
								<>
									<H1>
										{expired
											? "Se terminó el tiempo para pagar"
											: "Falta el pago para confirmar tu reserva"}
									</H1>
									<Lead>
										{expired
											? "Si los lugares siguen libres, podés pagar igual y queda confirmada."
											: `Te guardamos los lugares mientras pagás (${AGENCY.policy.holdMinutes} minutos desde que enviaste tus datos).`}
									</Lead>
									<PayNow id={booking.id} total={total} tourId={t.id} />
								</>
							)}
						</div>
						<Stack sub>
							<TicketStub
								title={t.title}
								from="MVD"
								to={CODES[t.place] || t.place.slice(0, 3).toUpperCase()}
								details={[
									{ label: "Salida", value: cap(formatDate(dep.date)) },
									...(dep.endDate
										? [
												{
													label: "Regreso",
													value: cap(formatDate(dep.endDate)),
												},
											]
										: []),
									{ label: "Viajeros", value: travellers },
								]}
								total={total}
								status={status.label}
								statusTone={status.tone}
								code={code}
							/>
							<div className="flex flex-wrap items-center gap-3">
								{/* Only a trip that's on goes in the calendar. */}
								{confirmed ? (
									<ButtonLink
										variant="secondary"
										href={icsHref({
											code,
											title: t.title,
											start: dep.date,
											end: dep.endDate,
											location: detail.meeting.title,
										})}
										download={`${code}.ics`}
									>
										<CalendarPlus data-icon="inline-start" />
										Agregar al calendario
									</ButtonLink>
								) : null}
								<ButtonLink variant="outline" href="/mis-viajes">
									Ver mis viajes
								</ButtonLink>
							</div>
						</Stack>
						{booking.status === "confirmed" ? (
							<section aria-labelledby="next-h" className="flex flex-col gap-6">
								<H3 id="next-h">Próximos pasos</H3>
								<ol>
									{steps.map((x) => (
										<li
											key={x.title}
											className="grid grid-cols-[48px_1fr] items-start gap-4 border-t py-4 last:border-b"
										>
											<IconTile>{x.icon}</IconTile>
											<div>
												<strong className="mt-3 block font-semibold">
													{x.title}
												</strong>
												<p className="mt-1 text-muted-foreground">{x.text}</p>
											</div>
										</li>
									))}
								</ol>
							</section>
						) : null}
					</Stack>
					<Aside aria-label={confirmed ? "Antes de viajar" : "Ayuda"}>
						{/* What to pack and how to cancel only once the trip is on; until then (or once
						    cancelled) the way to ask is all that's useful here. */}
						{confirmed ? (
							<>
								<Card className="gap-4 px-6">
									<H4 id="bring-h">Qué llevar</H4>
									<Includes
										includedTitle={false}
										included={[
											"Cédula o pasaporte vigente",
											"Calzado cómodo para caminar",
											"Abrigo liviano para la noche",
											"Protector solar y gorro",
										]}
									/>
								</Card>
								<Alert>
									<Info />
									<AlertTitle>¿Cambio de planes?</AlertTitle>
									<AlertDescription>
										{freeCancel
											? `Podés cancelar sin costo hasta el ${deadline}: escribinos con tu código ${code}.`
											: `Ya pasó el plazo para cancelar sin costo (${AGENCY.policy.freeUntilDays} días antes de la salida). Escribinos igual y vemos qué se puede hacer.`}
									</AlertDescription>
								</Alert>
							</>
						) : null}
						<WhatsAppButton
							phone={AGENCY.whatsapp}
							block
							message={`Hola, tengo una consulta sobre mi reserva ${code}.`}
						>
							Escribinos por WhatsApp
						</WhatsAppButton>
					</Aside>
				</Split>
			</div>
		</Page>
	);
}
