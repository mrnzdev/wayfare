import {
	CalendarPlus,
	Check,
	Clock,
	CreditCard,
	Info,
	MapPin,
	MessageCircle,
} from "lucide-react";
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
import { Card } from "#/components/ui/card";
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
import type { BookingView } from "#/server/bookings";

/** /confirmacion?reserva=<id>: the booking's private id, nothing personal in the URL. */
export type ConfirmationSearch = { reserva: string };

// The ticket's badge for each answer the agency can give.
const STATUS = {
	received: { label: "Por confirmar", tone: "outline" },
	confirmed: { label: "Confirmada", tone: "lagoon" },
	cancelled: { label: "Cancelada", tone: "destructive" },
} as const;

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

export default function ConfirmationPage({ view }: { view: BookingView }) {
	const { detail, departure: dep, booking } = view;
	const t = detail.tour;
	const { total, code } = booking;
	const status =
		STATUS[booking.status === "held" ? "received" : booking.status];
	const firstName = booking.contact?.name.split(/\s+/)[0];
	const email = booking.contact?.email;
	const pay = booking.payment;
	const travellers = [
		plural(booking.adults, "adulto", "adultos"),
		booking.children ? plural(booking.children, "menor", "menores") : "",
	]
		.filter(Boolean)
		.join(", ");
	// Same format as everywhere else on the site ("jue 24 dic"), not 24/12/2026.
	const [y, m, d] = dep.date.split("-").map(Number);
	const deadline = formatDate(
		dateToIso(new Date(y, m - 1, d - AGENCY.policy.freeUntilDays)),
	);
	const payStep =
		pay?.method === "card" && pay.installments > 1
			? {
					title: "Pagá la primera cuota",
					text: `Elegiste ${pay.installments} cuotas de ${formatMoney(total / pay.installments)} con tarjeta. El primer cobro se hace cuando confirmamos la salida.`,
				}
			: pay?.method === "cash"
				? {
						title: "Pagá en Abitab o Redpagos",
						text: "Te mandamos el código de pago por email. Tenés 48 h para pagar o el lugar se libera.",
					}
				: pay?.method === "transfer"
					? {
							title: "Hacé la transferencia",
							text: "Te mandamos los datos de la cuenta por email. Confirmamos en 24 h hábiles.",
						}
					: {
							title: "El pago",
							text: `Total ${formatMoney(total)}. El cobro se hace cuando confirmamos la salida.`,
						};
	const steps = [
		{
			icon: <Clock className="size-6" />,
			title: `Te confirmamos en menos de ${AGENCY.policy.confirmHours} h`,
			text: `Por email y WhatsApp. Si tenés dudas, mencioná tu código ${code}.`,
		},
		{
			icon: <CreditCard className="size-6" />,
			title: payStep.title,
			text: payStep.text,
		},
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
							) : (
								<>
									<IconTile ok>
										<Check className="size-6" strokeWidth={2.6} />
									</IconTile>
									<H1>
										¡Listo{firstName ? `, ${firstName}` : ""}! Nos vemos en{" "}
										{t.place}.
									</H1>
									{booking.status === "confirmed" ? (
										<Lead>Tu reserva está confirmada.</Lead>
									) : (
										// Received, not confirmed: the agency confirms within policy.confirmHours.
										<Lead>
											Recibimos tu reserva y te guardamos los lugares. Te la
											confirmamos en menos de {AGENCY.policy.confirmHours} h
											{email ? ` a ${email}` : " por email"} y por WhatsApp.
										</Lead>
									)}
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
								<ButtonLink variant="outline" href="/mis-viajes">
									Ver mis viajes
								</ButtonLink>
							</div>
						</Stack>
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
					</Stack>
					<Aside aria-label="Antes de viajar">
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
								Podés cancelar sin costo hasta el {deadline} desde Mis viajes o
								escribiéndonos.
							</AlertDescription>
						</Alert>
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
