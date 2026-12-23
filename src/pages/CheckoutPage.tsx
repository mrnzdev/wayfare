import { useNavigate } from "@tanstack/react-router";
import {
	ArrowRight,
	ChevronDown,
	Clock,
	Lock,
	TriangleAlert,
} from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Aside, H1, H3, Split } from "#/components/page";
import { AgencyLogo } from "#/components/site";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "#/components/ui/dialog";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Spinner } from "#/components/ui/spinner";
import {
	ButtonLink,
	CheckoutSteps,
	formatDates,
	formatMoney,
	OrderSummary,
	plural,
	Turnstile,
	type TurnstileHandle,
	waHref,
} from "#/components/wayfare";
import { AGENCY, TERMS } from "#/data/agency";
import { PHOTOS } from "#/data/photos";
import { remember, TRIPS } from "#/lib/stored";
import type { BookingView } from "#/server/bookings";
import { submitBooking } from "#/server/bookings";

/** /checkout?reserva=<id>: the held booking being filled in. */
export type CheckoutSearch = { reserva: string };

const DOCS = [
	{ value: "ci", label: "Cédula uruguaya" },
	{ value: "dni", label: "DNI argentino" },
	{ value: "rg", label: "RG / CPF (Brasil)" },
	{ value: "pas", label: "Pasaporte" },
];

// Label + input + hint + error, wired with ids for screen readers.
function TextField(
	p: {
		label: string;
		error?: string;
		hint?: ReactNode;
		optional?: boolean;
	} & React.ComponentProps<"input">,
) {
	const { label, error, hint, optional, className, ...input } = p;
	const id = useId();
	const desc = [error && `${id}-e`, hint && `${id}-h`]
		.filter(Boolean)
		.join(" ");
	return (
		<Field data-invalid={!!error} className={className}>
			<FieldLabel htmlFor={id} className="w-full justify-between">
				{label}
				{optional ? (
					<span className="font-normal text-muted-foreground">Opcional</span>
				) : null}
			</FieldLabel>
			<Input
				id={id}
				aria-invalid={!!error || undefined}
				aria-describedby={desc || undefined}
				{...input}
			/>
			{error ? (
				<FieldError id={`${id}-e`}>
					<TriangleAlert className="mt-0.5 size-4 shrink-0" />
					{error}
				</FieldError>
			) : null}
			{hint ? <FieldDescription id={`${id}-h`}>{hint}</FieldDescription> : null}
		</Field>
	);
}

// Document type and number side by side: one belongs to the other.
function DocFields(p: { suffix?: string; hint?: string }) {
	const id = useId();
	const [type, setType] = useState("ci");
	return (
		<>
			<Field>
				<FieldLabel id={`${id}-type`}>Documento</FieldLabel>
				<Select
					items={DOCS}
					value={type}
					onValueChange={(v) => setType(String(v))}
					name={`doctype${p.suffix || ""}`}
				>
					<SelectTrigger aria-labelledby={`${id}-type`} className="w-full">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{DOCS.map((d) => (
							<SelectItem key={d.value} value={d.value}>
								{d.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</Field>
			<TextField
				label="Número de documento"
				name={`doc${p.suffix || ""}`}
				// Cédula and DNI are digits; passports and RG have letters too.
				inputMode={type === "ci" || type === "dni" ? "numeric" : "text"}
				hint={p.hint}
			/>
		</>
	);
}

// The conditions behind the checkbox, readable before accepting them.
function TermsDialog() {
	return (
		<Dialog>
			<DialogTrigger
				render={
					<Button variant="link" className="ml-7 self-start text-small" />
				}
			>
				Leer las condiciones
			</DialogTrigger>
			<DialogContent className="md:max-w-lg">
				<DialogHeader>
					<DialogTitle>Condiciones de la reserva</DialogTitle>
					<DialogDescription>{AGENCY.registry}</DialogDescription>
				</DialogHeader>
				<dl className="flex flex-col gap-4">
					{TERMS.map((x) => (
						<div key={x.title}>
							<dt className="font-semibold">{x.title}</dt>
							<dd className="mt-1 text-muted-foreground">{x.text}</dd>
						</div>
					))}
				</dl>
			</DialogContent>
		</Dialog>
	);
}

/**
 * How long the seats stay held, counted in the browser (the server's clock and time zone would make
 * the first render disagree). Before it mounts, the agency's policy says it in general terms.
 */
function HoldNotice({ until }: { until: string | null }) {
	const [now, setNow] = useState<number | null>(null);
	useEffect(() => {
		setNow(Date.now());
		const t = setInterval(() => setNow(Date.now()), 15_000);
		return () => clearInterval(t);
	}, []);
	const left =
		now === null || !until
			? null
			: Math.ceil((new Date(until).getTime() - now) / 60_000);
	if (left !== null && left <= 0)
		return (
			<Alert>
				<Clock />
				<AlertTitle>Se terminó el tiempo para guardar tus lugares</AlertTitle>
				<AlertDescription>
					Si siguen libres, igual podés enviar la reserva. Si no, te avisamos y
					elegís otra fecha.
				</AlertDescription>
			</Alert>
		);
	return (
		<Alert>
			<Clock />
			<AlertTitle aria-live="polite">
				{left === null
					? `Te guardamos los lugares por ${AGENCY.policy.holdMinutes} minutos`
					: left === 1
						? "Te guardamos los lugares 1 minuto más"
						: `Te guardamos los lugares ${left} minutos más`}
			</AlertTitle>
			<AlertDescription>
				Si no terminás antes, se liberan para otras personas.
			</AlertDescription>
		</Alert>
	);
}

export default function CheckoutPage({ view }: { view: BookingView }) {
	const { detail, departure: dep, booking } = view;
	const navigate = useNavigate();
	const id = useId();
	const t = detail.tour;
	const { adults, children, total } = booking;
	const [gone, setGone] = useState(false);
	const goneRef = useRef<HTMLDivElement>(null);
	const human = useRef<TurnstileHandle>(null);
	// The message is at the top and they submitted at the bottom: bring it to them.
	useEffect(() => {
		if (gone) goneRef.current?.focus();
	}, [gone]);
	const otherDates = `/tours/${t.id}?personas=${adults + children}#reservar`;
	const travellers = [
		plural(adults, "adulto", "adultos"),
		children ? plural(children, "menor", "menores") : "",
	]
		.filter(Boolean)
		.join(", ");
	const companions = adults + children - 1;
	const [terms, setTerms] = useState(false);
	const [errors, setErrors] = useState<{
		name?: string;
		email?: string;
		terms?: string;
	}>({});
	const [busy, setBusy] = useState(false);
	const dates = formatDates(dep.date, dep.endDate);

	async function submit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (busy) return;
		const fd = new FormData(e.currentTarget);
		const g = (k: string) => String(fd.get(k) ?? "").trim();
		// The common slips are caught here first (same messages as the server, which checks again).
		const next: typeof errors = {};
		if (!g("name")) next.name = "Escribí tu nombre y apellido.";
		if (!/^\S+@\S+\.\S+$/.test(g("email")))
			next.email = "Revisá el email: debe tener el formato nombre@dominio.com.";
		if (!terms)
			next.terms = "Necesitamos que aceptes las condiciones para reservar.";
		if (showErrors(next)) return;
		setBusy(true);
		const form = {
			name: g("name"),
			email: g("email"),
			phone: g("tel"),
			docType: g("doctype"),
			doc: g("doc"),
			companions: Array.from({ length: companions }, (_, i) => ({
				name: g(`name${i + 2}`),
				docType: g(`doctype${i + 2}`),
				doc: g(`doc${i + 2}`),
			})),
			terms,
		};
		const r = await (human.current?.token() ?? Promise.resolve(""))
			.then((token) => submitBooking({ data: { id: booking.id, form, token } }))
			.catch((err: Error) => {
				toast.error(
					err.message || "No pudimos enviar la reserva. Probá de nuevo.",
				);
				return null;
			});
		// The token works once: a retry (an error, or back from Mercado Pago) needs a new one.
		human.current?.reset();
		setBusy(false);
		if (!r) return;
		if (r.ok) {
			// Sent: it's theirs now, so "Mis viajes" on this device lists it (even if they never come back
			// from Mercado Pago).
			remember(TRIPS, booking.id);
			// To Mercado Pago (or, in local dev, the simulated checkout); it brings them back to the booking.
			window.location.assign(r.payUrl);
			return;
		}
		if ("errors" in r) showErrors(r.errors);
		else setGone(true);
	}

	// Editing a field takes its error away; it's checked again on the next submit.
	const clearError = (k: keyof typeof errors) =>
		errors[k] && setErrors(({ [k]: _, ...rest }) => rest);

	// Shows field errors and moves focus to the first one; true when there were any.
	function showErrors(next: typeof errors) {
		setErrors(next);
		const first = Object.keys(next)[0];
		if (!first) return false;
		const el =
			first === "terms"
				? document.getElementById(`${id}-terms`)
				: document.querySelector<HTMLElement>(`[name="${first}"]`);
		el?.focus();
		return true;
	}

	const summary = (
		<OrderSummary
			title={t.title}
			place={t.place}
			tone={t.tone}
			image={PHOTOS[t.id]?.[0].thumb}
			rows={[
				{ icon: "calendar", label: "Fechas", value: dates },
				{ icon: "users", label: "Viajeros", value: travellers },
			]}
			lines={[
				{
					label: `${plural(adults, "adulto", "adultos")} × ${formatMoney(dep.price)}`,
					amount: dep.price * adults,
				},
				...(children
					? [
							{
								label: `${plural(children, "menor", "menores")} × ${formatMoney(detail.childPrice)}`,
								amount: detail.childPrice * children,
							},
						]
					: []),
			]}
			total={total}
			note={`Cancelás sin costo hasta ${AGENCY.policy.freeUntilDays} días antes.`}
		/>
	);

	return (
		<>
			<header className="border-b bg-background">
				<div className="container-page flex h-header items-center gap-6">
					<AgencyLogo size={24} />
					<span className="type-label ml-auto inline-flex items-center gap-2 text-muted-foreground">
						<Lock className="size-4" aria-hidden />
						Pago seguro
					</span>
				</div>
			</header>
			<main id="main" className="pb-16 md:pb-24">
				<div className="container-page">
					<CheckoutSteps
						className="mt-8"
						steps={["Fecha y viajeros", "Datos y pago", "Listo"]}
						current={1}
						onStepClick={() =>
							navigate({
								to: "/tours/$slug",
								params: { slug: t.id },
								search: { personas: adults + children, salida: dep.id },
								hash: "reservar",
							})
						}
					/>
					<H1 className="mt-8">Completá tus datos</H1>
					<Split className="mt-8">
						{/* Phones and tablets: one line with the trip and total, so the form starts in the first screen. */}
						<details className="group motion-collapse -mt-4 rounded-lg bg-card shadow-[inset_0_0_0_1px_var(--line)] lg:hidden">
							<summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
								<span className="flex min-w-0 flex-1 flex-col">
									<span className="truncate font-semibold">{t.title}</span>
									<span className="text-small text-muted-foreground first-letter:uppercase">
										{dates} · {travellers}
									</span>
								</span>
								<span className="font-display text-h3 tabular-nums">
									{formatMoney(total)}
								</span>
								<ChevronDown
									className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-wf group-open:rotate-180"
									aria-hidden
								/>
							</summary>
							<div className="p-1 pt-0">{summary}</div>
						</details>
						{/* POST (like every form with personal data): tapped before the page is interactive,
						    the browser sends the form itself, and POST keeps it out of the URL. */}
						<form
							method="post"
							className="flex min-w-0 flex-col gap-12"
							noValidate
							onSubmit={submit}
						>
							{gone ? (
								<Alert
									ref={goneRef}
									tabIndex={-1}
									variant="destructive"
									role="alert"
									className="scroll-mt-24 outline-none"
								>
									<TriangleAlert />
									<AlertTitle>Esos lugares ya no están libres</AlertTitle>
									<AlertDescription>
										Se terminó el tiempo para guardarlos y alguien más los
										reservó.{" "}
										<a
											className="font-semibold underline underline-offset-3"
											href={otherDates}
										>
											Elegí otra fecha
										</a>
										.
									</AlertDescription>
								</Alert>
							) : (
								<HoldNotice until={booking.holdUntil} />
							)}
							<section aria-labelledby="v1-h" className="flex flex-col gap-6">
								<H3 id="v1-h">Viajero principal</H3>
								<FieldGroup className="grid grid-cols-1 gap-6 md:grid-cols-2">
									<TextField
										label="Nombre y apellido"
										name="name"
										autoComplete="name"
										error={errors.name}
										onChange={() => clearError("name")}
										className="md:col-span-2"
									/>
									<TextField
										label="Email"
										name="email"
										type="email"
										autoComplete="email"
										error={errors.email}
										onChange={() => clearError("email")}
										hint="Te mandamos ahí la reserva."
									/>
									<TextField
										label="Celular"
										name="tel"
										type="tel"
										inputMode="tel"
										autoComplete="tel"
										placeholder="+598 99 123 456"
										optional
										hint="Para avisos el día del viaje por WhatsApp."
									/>
									<DocFields hint="Lo pide el seguro de viaje." />
								</FieldGroup>
							</section>
							{Array.from({ length: companions }, (_, i) => i + 1).map((n) => (
								<section
									key={`companion-${n}`}
									aria-labelledby={`v${n + 1}-h`}
									className="flex flex-col gap-6"
								>
									<H3 id={`v${n + 1}-h`}>
										{companions === 1 ? "Acompañante" : `Acompañante ${n}`}
									</H3>
									<FieldGroup className="grid grid-cols-1 gap-6 md:grid-cols-2">
										<TextField
											label="Nombre y apellido"
											name={`name${n + 1}`}
											className="md:col-span-2"
										/>
										<DocFields suffix={String(n + 1)} />
									</FieldGroup>
								</section>
							))}
							<section aria-labelledby="pay-h" className="flex flex-col gap-3">
								<H3 id="pay-h">Pago</H3>
								<p className="text-muted-foreground">
									Pagás {formatMoney(total)} en Mercado Pago: tarjeta hasta{" "}
									{detail.installments} cuotas sin recargo, saldo de Mercado
									Pago o efectivo en Abitab y Redpagos. La reserva queda
									confirmada cuando se acredita el pago.
								</p>
							</section>
							<div className="flex flex-col gap-4">
								<Field orientation="horizontal" data-invalid={!!errors.terms}>
									<Checkbox
										id={`${id}-terms`}
										checked={terms}
										onCheckedChange={(v) => {
											setTerms(v === true);
											clearError("terms");
										}}
										aria-invalid={!!errors.terms || undefined}
										aria-describedby={
											errors.terms ? `${id}-terms-e` : undefined
										}
									/>
									<FieldLabel
										htmlFor={`${id}-terms`}
										className="text-body font-normal"
									>
										Acepto las condiciones de la reserva y la política de
										cancelación
									</FieldLabel>
								</Field>
								<TermsDialog />
								{errors.terms ? (
									<FieldError id={`${id}-terms-e`} className="pl-8">
										<TriangleAlert className="mt-0.5 size-4 shrink-0" />
										{errors.terms}
									</FieldError>
								) : null}
								{/* The summary is far above on phones: repeat the total where they confirm. */}
								<p className="flex items-baseline justify-between font-semibold lg:hidden">
									Total
									<span className="font-display text-h2 tabular-nums">
										{formatMoney(total)}
									</span>
								</p>
								{gone ? null : <Turnstile ref={human} action="checkout" />}
								{/* Seats gone: paying is off, so the button leads to the way forward instead. */}
								{gone ? (
									<ButtonLink size="lg" className="w-full" href={otherDates}>
										Elegir otra fecha
										<ArrowRight data-icon="inline-end" />
									</ButtonLink>
								) : (
									// aria-disabled (not disabled) while busy keeps focus on the button.
									<Button
										type="submit"
										size="lg"
										className="w-full"
										aria-busy={busy || undefined}
										aria-disabled={busy || undefined}
									>
										{busy ? <Spinner data-icon="inline-start" /> : null}
										Ir a pagar {formatMoney(total)}
										{busy ? null : <ArrowRight data-icon="inline-end" />}
									</Button>
								)}
								<p className="text-center text-small text-muted-foreground">
									Te llevamos a Mercado Pago para pagar.{" "}
									<a
										className="rounded-sm font-semibold text-foreground underline decoration-line-strong underline-offset-3"
										href={waHref(
											AGENCY.whatsapp,
											`Hola, tengo una duda con mi reserva de ${t.title}.`,
										)}
										target="_blank"
										rel="noopener noreferrer"
									>
										¿Dudas? Escribinos por WhatsApp
									</a>
								</p>
							</div>
						</form>
						<Aside aria-label="Resumen de la reserva" className="max-lg:hidden">
							{summary}
						</Aside>
					</Split>
				</div>
			</main>
		</>
	);
}
