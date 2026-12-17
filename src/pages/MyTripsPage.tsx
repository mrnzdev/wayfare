import { useNavigate } from "@tanstack/react-router";
import {
	ArrowRight,
	CalendarDays,
	Route,
	ShieldCheck,
	Users,
} from "lucide-react";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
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
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import { Field, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import {
	ButtonLink,
	cap,
	ErrorText,
	formatDate,
	formatRange,
	isoToDate,
	plural,
	TripCard,
	WhatsAppButton,
} from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import { PHOTOS } from "#/data/photos";
import { remember, SAVED, TRIPS, useStored } from "#/lib/stored";
import { findTrip, myTrips, type Trip } from "#/server/bookings";

const time = new Intl.DateTimeFormat("es-UY", {
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});
const todayIso = () => new Date().toLocaleDateString("sv"); // YYYY-MM-DD, local

function countdown(date: string) {
	const days = Math.round(
		(isoToDate(date).getTime() - isoToDate(todayIso()).getTime()) / 86_400_000,
	);
	return days <= 0 ? "Hoy" : days === 1 ? "Mañana" : `En ${days} días`;
}

/** What a booking's card says and offers, from its status and dates. */
function TripItem({ trip, past }: { trip: Trip; past: boolean }) {
	const page = `/confirmacion?reserva=${trip.id}`;
	const travellers = [
		plural(trip.adults, "adulto", "adultos"),
		trip.children ? plural(trip.children, "menor", "menores") : "",
	]
		.filter(Boolean)
		.join(", ");
	let status: string;
	let tone: "lagoon" | "brand" | "default" | "outline";
	let note: string | undefined;
	let actions: React.ReactNode;
	const detail = (
		<ButtonLink size="sm" variant="outline" href={page}>
			Ver reserva
		</ButtonLink>
	);
	if (trip.status === "cancelled") {
		status = "Cancelada";
		tone = "default";
		actions = (
			<ButtonLink size="sm" variant="ghost" href={`/tours/${trip.tourId}`}>
				Ver otras fechas
			</ButtonLink>
		);
	} else if (trip.paidWithoutSeats) {
		status = "Pago recibido";
		tone = "outline";
		note =
			"Pagaste cuando ya no quedaba lugar. La agencia te va a escribir para ofrecerte otra fecha o devolverte el dinero.";
		actions = detail;
	} else if (trip.status === "received") {
		const live = (trip.holdUntil ?? "") > new Date().toISOString();
		status = live ? "Pago pendiente" : "Sin pagar";
		tone = live ? "brand" : "outline";
		note = trip.couponExpires
			? `Pagá en Abitab o Redpagos antes del ${formatDate(trip.couponExpires.slice(0, 10))}, o el lugar se libera.`
			: live && trip.holdUntil
				? `Te guardamos el lugar hasta las ${time.format(new Date(trip.holdUntil))}.`
				: "El tiempo para pagar terminó. Si todavía hay lugar, podés pagar igual.";
		actions = (
			<ButtonLink size="sm" href={page}>
				Pagar
				<ArrowRight data-icon="inline-end" />
			</ButtonLink>
		);
	} else if (past) {
		status = "Finalizado";
		tone = "default";
		actions = (
			<ButtonLink size="sm" variant="ghost" href={`/tours/${trip.tourId}`}>
				Volver a reservar
			</ButtonLink>
		);
	} else {
		status = "Confirmada";
		tone = "lagoon";
		actions = (
			<>
				{detail}
				<WhatsAppButton
					phone={AGENCY.whatsapp}
					size="sm"
					message={`Hola, tengo una consulta sobre mi reserva ${trip.code}.`}
				>
					WhatsApp
				</WhatsAppButton>
			</>
		);
	}
	return (
		<TripCard
			href={page}
			title={trip.title}
			place={trip.place}
			code={trip.code}
			tone={trip.tone}
			image={PHOTOS[trip.tourId]?.[0]?.thumb}
			dates={cap(formatRange(trip.date, trip.endDate ?? undefined))}
			travellers={travellers}
			countdown={
				// Only for a trip that's on: an unpaid booking counting down reads like it's happening.
				!past && trip.status === "confirmed" ? countdown(trip.date) : undefined
			}
			status={status}
			statusTone={tone}
			note={note}
			noteTone={trip.status === "received" ? "alert" : undefined}
			past={past || trip.status === "cancelled"}
			actions={actions}
		/>
	);
}

/** "Buscar mi reserva": code + email give back a booking made on another device. */
function FindTrip() {
	const id = useId();
	const navigate = useNavigate();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	async function submit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (busy) return;
		const f = new FormData(e.currentTarget);
		setBusy(true);
		setError("");
		const r = await findTrip({
			data: { code: f.get("code"), email: f.get("email") },
		}).catch(() => undefined);
		setBusy(false);
		if (r === undefined)
			return setError("No pudimos buscar ahora. Probá de nuevo en un rato.");
		if (!r)
			return setError(
				"No encontramos una reserva con ese código y email. Revisá el email de confirmación.",
			);
		remember(TRIPS, r.id);
		toast("Encontramos tu reserva");
		navigate({ to: "/confirmacion", search: { reserva: r.id } });
	}
	return (
		<form
			method="post"
			onSubmit={submit}
			noValidate
			className="flex flex-col gap-4"
		>
			<Field data-invalid={!!error}>
				<FieldLabel htmlFor={`${id}-code`}>Código de reserva</FieldLabel>
				<Input
					id={`${id}-code`}
					name="code"
					placeholder="WF-7Q2K"
					autoCapitalize="characters"
					autoComplete="off"
					spellCheck={false}
					required
					aria-describedby={error ? `${id}-e` : undefined}
				/>
			</Field>
			<Field data-invalid={!!error}>
				<FieldLabel htmlFor={`${id}-email`}>
					Email con el que reservaste
				</FieldLabel>
				<Input
					id={`${id}-email`}
					name="email"
					type="email"
					autoComplete="email"
					required
					aria-describedby={error ? `${id}-e` : undefined}
				/>
			</Field>
			{error ? (
				<div role="alert">
					<ErrorText id={`${id}-e`}>{error}</ErrorText>
				</div>
			) : null}
			<Button
				type="submit"
				variant="outline"
				aria-busy={busy || undefined}
				aria-disabled={busy || undefined}
			>
				{busy ? <Spinner data-icon="inline-start" /> : null}
				Buscar mi reserva
			</Button>
		</form>
	);
}

function TripsSkeleton() {
	return (
		<div className="flex flex-col gap-4" aria-busy="true">
			<span className="sr-only">Cargando tus viajes</span>
			{[0, 1].map((i) => (
				<Card key={i} className="flex-row gap-4 p-4 md:gap-6">
					<Skeleton className="size-18 shrink-0 rounded-md md:size-30" />
					<div className="flex flex-1 flex-col gap-3">
						<Skeleton className="h-3 w-1/3" />
						<Skeleton className="h-6 w-2/3" />
						<Skeleton className="h-3 w-1/2" />
					</div>
				</Card>
			))}
		</div>
	);
}

export default function MyTripsPage() {
	const { tours } = useCatalog();
	const ids = useStored(TRIPS);
	const savedIds = useStored(SAVED);
	const [trips, setTrips] = useState<Trip[] | null>(null);
	// The list lives on this device: load it once it's known (after hydration), and again when it
	// changes (a booking found, another tab).
	const key = ids?.join(",");
	useEffect(() => {
		if (key === undefined) return;
		if (!key) return setTrips([]);
		let on = true;
		myTrips({ data: key.split(",") })
			.then((t) => on && setTrips(t))
			.catch(() => on && setTrips([]));
		return () => {
			on = false;
		};
	}, [key]);

	const today = todayIso();
	const upcoming = (trips ?? []).filter(
		(t) => t.status !== "cancelled" && (t.endDate ?? t.date) >= today,
	);
	// Soonest first; the rest newest first (as loaded).
	upcoming.reverse();
	const earlier = (trips ?? []).filter((t) => !upcoming.includes(t));
	const saved = (savedIds ?? [])
		.map((id) => tours.find((t) => t.id === id))
		.filter((t) => t !== undefined);
	const name = trips?.find((t) => t.name)?.name;
	// On their way: confirmed only. Unpaid ones are said apart; one paid after its seats were taken is
	// listed (the agency is on it) but is neither.
	const going = upcoming.filter((t) => t.status === "confirmed").length;
	const unpaid = upcoming.filter(
		(t) => t.status !== "confirmed" && !t.paidWithoutSeats,
	).length;
	const loading = trips === null;
	const none = trips?.length === 0;

	const lead = loading
		? "Tus reservas y los tours que guardaste."
		: none
			? "Tus reservas y los tours que guardaste en este dispositivo."
			: `${name ? `Hola, ${name}. ` : ""}${
					going || unpaid
						? `Tenés ${[
								going && `${plural(going, "viaje", "viajes")} en camino`,
								unpaid &&
									`${plural(unpaid, "reserva", "reservas")} esperando el pago`,
							]
								.filter(Boolean)
								.join(" y ")}.`
						: upcoming.length
							? "La agencia te va a escribir por tu reserva."
							: "No tenés viajes próximos."
				}`;

	return (
		<Page current="viajes">
			<div className="container-page">
				<div className="flex flex-col gap-2 pt-12">
					<H1>Mis viajes</H1>
					<Lead>{lead}</Lead>
				</div>
				<Split>
					{loading ? (
						<TripsSkeleton />
					) : none ? (
						<Empty>
							<EmptyHeader>
								<EmptyMedia variant="icon">
									<Route />
								</EmptyMedia>
								<EmptyTitle>
									<h2>Todavía no hay viajes acá</h2>
								</EmptyTitle>
								<EmptyDescription>
									Cuando reserves desde este dispositivo, tu viaje aparece acá
									con fechas, pagos y punto de encuentro. ¿Reservaste desde otro
									lado? Buscalo con tu código y tu email.
								</EmptyDescription>
							</EmptyHeader>
							<EmptyContent>
								<ButtonLink href="/salidas">
									Ver salidas
									<ArrowRight data-icon="inline-end" />
								</ButtonLink>
							</EmptyContent>
						</Empty>
					) : (
						<Stack>
							{upcoming.length ? (
								<section aria-labelledby="up-h" className="flex flex-col gap-6">
									<H3 id="up-h">Próximos</H3>
									<div className="flex flex-col gap-4">
										{upcoming.map((t) => (
											<TripItem key={t.id} trip={t} past={false} />
										))}
									</div>
								</section>
							) : null}
							{earlier.length ? (
								<section
									aria-labelledby="past-h"
									className="flex flex-col gap-6"
								>
									<H3 id="past-h">Anteriores</H3>
									<div className="flex flex-col gap-4">
										{earlier.map((t) => (
											<TripItem
												key={t.id}
												trip={t}
												past={(t.endDate ?? t.date) < today}
											/>
										))}
									</div>
								</section>
							) : null}
						</Stack>
					)}
					<Aside aria-label="Buscar y ayuda">
						<Stack>
							<Card className="gap-4 px-6">
								<H4>¿No ves tu reserva?</H4>
								<p className="text-small text-muted-foreground">
									Está en el email de confirmación: buscala con el código (WF-…)
									y el email con el que reservaste.
								</p>
								<FindTrip />
							</Card>
							<Card className="gap-4 px-6">
								<H4>¿Necesitás cambiar algo?</H4>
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
						</Stack>
					</Aside>
				</Split>
				{saved.length ? (
					<Section aria-labelledby="saved-h">
						<SectionHeader id="saved-h" title="Guardados" />
						<Rail>
							{saved.map((t) => (
								<TourCardFor key={t.id} tour={t} />
							))}
						</Rail>
					</Section>
				) : none ? (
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
