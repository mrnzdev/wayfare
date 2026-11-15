import {
	ArrowRight,
	CalendarDays,
	Route,
	ShieldCheck,
	Users,
} from "lucide-react";
import {
	Aside,
	H1,
	H3,
	H4,
	Lead,
	Rail,
	Section,
	SectionHeader,
	Split,
	Stack,
} from "#/components/page";
import { Page, TourCardFor, useCatalog } from "#/components/site";
import { Card } from "#/components/ui/card";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import { ButtonLink, TripCard, WhatsAppButton } from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import { PHOTOS } from "#/data/photos";

// ponytail: sample bookings until the backend exists; the shape mirrors what the bookings API will return.
const UPCOMING = [
	{
		tour: "colonia",
		code: "WF-7Q2K",
		dates: "Vie 15 ene – dom 17 ene",
		travellers: "2 adultos",
		countdown: "En 12 días",
		status: "Confirmada",
		statusTone: "lagoon",
		note: "Pagás en 6 cuotas de U$S 173. La próxima se cobra el vie 15 ene.",
	},
	{
		tour: "polonio",
		code: "WF-9M4T",
		dates: "Sáb 13 feb – dom 14 feb",
		travellers: "2 adultos, 1 menor",
		countdown: "En 41 días",
		status: "Pago pendiente",
		statusTone: "brand",
		noteTone: "alert",
		note: "Pagá antes del mar 5 ene en Abitab o Redpagos con el código 4821 9930, o el lugar se libera.",
		pending: true,
	},
] as const;
const PAST = [
	{
		tour: "tannat",
		code: "WF-2C7A",
		dates: "Sáb 12 abr 2026",
		travellers: "2 adultos",
		status: "Finalizado",
		statusTone: "default",
		review: true,
	},
	{
		tour: "mvd",
		code: "WF-5H1D",
		dates: "Dom 9 nov 2025",
		travellers: "1 adulto",
		status: "Finalizado",
		statusTone: "default",
	},
] as const;

type Booking = (typeof UPCOMING)[number] | (typeof PAST)[number];

function Trip({ b, past }: { b: Booking; past?: boolean }) {
	const t = useCatalog().tours.find((x) => x.id === b.tour);
	if (!t) return null;
	const actions = past ? (
		<>
			{"review" in b ? (
				<ButtonLink
					size="sm"
					variant="outline"
					href={`/tours/${t.id}#opiniones`}
				>
					Dejá tu opinión
				</ButtonLink>
			) : null}
			<ButtonLink size="sm" variant="ghost" href={`/tours/${t.id}`}>
				Volver a reservar
			</ButtonLink>
		</>
	) : "pending" in b ? (
		<>
			<ButtonLink size="sm" href={`/tours/${t.id}`}>
				Pagar ahora
			</ButtonLink>
			<ButtonLink size="sm" variant="outline" href={`/tours/${t.id}`}>
				Ver detalle
			</ButtonLink>
		</>
	) : (
		<>
			<ButtonLink size="sm" variant="outline" href={`/tours/${t.id}`}>
				Ver detalle
			</ButtonLink>
			<WhatsAppButton
				phone={AGENCY.whatsapp}
				size="sm"
				message={`Hola, tengo una consulta sobre mi reserva ${b.code}.`}
			>
				WhatsApp
			</WhatsAppButton>
		</>
	);
	return (
		<TripCard
			href={`/tours/${t.id}`}
			title={t.title}
			place={t.place}
			code={b.code}
			tone={t.tone}
			image={PHOTOS[t.id]?.[0].thumb}
			dates={b.dates}
			travellers={b.travellers}
			countdown={"countdown" in b ? b.countdown : undefined}
			status={b.status}
			statusTone={b.statusTone}
			note={"note" in b ? b.note : undefined}
			noteTone={"noteTone" in b ? b.noteTone : undefined}
			past={past}
			actions={actions}
		/>
	);
}

export default function MyTripsPage({ empty }: { empty: boolean }) {
	const { tours } = useCatalog();
	return (
		<Page current="viajes">
			<div className="container-page">
				<div className="flex flex-col gap-2 pt-12">
					<H1>Mis viajes</H1>
					<Lead>
						{empty ? "Hola, Martín." : "Hola, Lucía. Tenés 2 viajes en camino."}
					</Lead>
				</div>
				<Split>
					{empty ? (
						<Empty>
							<EmptyHeader>
								<EmptyMedia variant="icon">
									<Route />
								</EmptyMedia>
								<EmptyTitle>
									<h2>Todavía no tenés viajes</h2>
								</EmptyTitle>
								<EmptyDescription>
									Cuando reserves una salida la vas a ver acá, con fechas, pagos
									y punto de encuentro. ¿Reservaste con otro email? Buscala con
									tu código WF.
								</EmptyDescription>
							</EmptyHeader>
							<EmptyContent>
								<ButtonLink href="/salidas">
									Ver salidas
									<ArrowRight data-icon="inline-end" />
								</ButtonLink>
								<ButtonLink
									href={`mailto:${AGENCY.contact.email}?subject=Buscar%20mi%20reserva`}
									variant="outline"
								>
									Buscar mi reserva
								</ButtonLink>
							</EmptyContent>
						</Empty>
					) : (
						<Stack>
							<section aria-labelledby="up-h" className="flex flex-col gap-6">
								<H3 id="up-h">Próximos</H3>
								<div className="flex flex-col gap-4">
									{UPCOMING.map((b) => (
										<Trip key={b.code} b={b} />
									))}
								</div>
							</section>
							<section aria-labelledby="past-h" className="flex flex-col gap-6">
								<H3 id="past-h">Anteriores</H3>
								<div className="flex flex-col gap-4">
									{PAST.map((b) => (
										<Trip key={b.code} b={b} past />
									))}
								</div>
							</section>
						</Stack>
					)}
					<Aside aria-label="Ayuda">
						<Card className="gap-4 px-6">
							<H4 id="help-h">¿Necesitás cambiar algo?</H4>
							<ul className="flex flex-col gap-3">
								{HELP.map(([I, text]) => (
									<li key={text} className="flex items-start gap-2">
										<I
											className="mt-1 size-4 shrink-0 text-muted-foreground"
											aria-hidden
										/>
										{text}
									</li>
								))}
							</ul>
							<WhatsAppButton
								phone={AGENCY.whatsapp}
								block
								message="Hola, quiero hacer un cambio en mi reserva."
							>
								Escribinos por WhatsApp
							</WhatsAppButton>
						</Card>
					</Aside>
				</Split>
				{empty ? (
					<Section aria-labelledby="pop-h">
						<SectionHeader id="pop-h" title="Para tu primera salida" />
						<Rail>
							{tours
								.filter((t) => !t.soldOut)
								.slice(0, 3)
								.map((t) => (
									<TourCardFor key={t.id} tour={t} />
								))}
						</Rail>
					</Section>
				) : null}
			</div>
		</Page>
	);
}

const HELP = [
	[
		CalendarDays,
		`Cambiar de fecha sin costo hasta ${AGENCY.policy.freeUntilDays} días antes.`,
	],
	[Users, "Sumar o sacar viajeros mientras haya lugar."],
	[ShieldCheck, "Cancelar con devolución según la política de cada salida."],
] as const;
