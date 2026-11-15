import { useNavigate } from "@tanstack/react-router";
import {
	ArrowRight,
	ChevronDown,
	Clock,
	Lock,
	TriangleAlert,
} from "lucide-react";
import { type ReactNode, useId, useState } from "react";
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
	CheckoutSteps,
	type Departure,
	formatDate,
	formatMoney,
	OrderSummary,
	PaymentOptions,
	plural,
	waHref,
} from "#/components/wayfare";
import { AGENCY, TERMS } from "#/data/agency";
import { PHOTOS } from "#/data/photos";
import type { TourDetail } from "#/lib/catalog";

export type CheckoutSearch = {
	tour: string;
	salida: string;
	adultos: number;
	menores: number;
};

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
	return (
		<>
			<Field>
				<FieldLabel id={`${id}-type`}>Documento</FieldLabel>
				<Select
					items={DOCS}
					defaultValue="ci"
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
				inputMode="numeric"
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

export default function CheckoutPage({
	detail,
	departure: dep,
	search,
}: {
	detail: TourDetail;
	/** Checked by the route: it exists and has room for the group. */
	departure: Departure;
	search: CheckoutSearch;
}) {
	const navigate = useNavigate();
	const id = useId();
	const t = detail.tour;
	const { adultos: adults, menores: children } = search;
	const total = dep.price * adults + detail.childPrice * children;
	const travellers = [
		plural(adults, "adulto", "adultos"),
		children ? plural(children, "menor", "menores") : "",
	]
		.filter(Boolean)
		.join(", ");
	const companions = adults + children - 1;
	const [pay, setPay] = useState("card");
	const [installments, setInstallments] = useState(String(detail.installments));
	const [terms, setTerms] = useState(false);
	const [errors, setErrors] = useState<{
		name?: string;
		email?: string;
		terms?: string;
	}>({});
	const [busy, setBusy] = useState(false);
	const dates = `${formatDate(dep.date)}${dep.endDate ? ` – ${formatDate(dep.endDate)}` : ""}`;
	// One payment, 3, and the agency's interest-free maximum (all interest-free by policy).
	const installmentItems = [...new Set([1, 3, detail.installments])]
		.filter((n) => n <= detail.installments)
		.map((n) => ({
			value: String(n),
			label:
				n === 1
					? `1 pago de ${formatMoney(total)}`
					: `${n} cuotas sin recargo de ${formatMoney(total / n)}`,
		}));

	function submit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (busy) return;
		const form = e.currentTarget;
		const el = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
		const next: typeof errors = {};
		if (!el("name").value.trim()) next.name = "Escribí tu nombre y apellido.";
		if (!/^\S+@\S+\.\S+$/.test(el("email").value))
			next.email = "Revisá el email: debe tener el formato nombre@dominio.com.";
		if (!terms)
			next.terms = "Necesitamos que aceptes las condiciones para reservar.";
		setErrors(next);
		const first = Object.keys(next)[0];
		if (first) {
			if (first === "terms") document.getElementById(`${id}-terms`)?.focus();
			else el(first).focus();
			return;
		}
		setBusy(true);
		// ponytail: no backend yet — the booking code is generated here; the API will return the real one.
		const code = `WF-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
		navigate({
			to: "/confirmacion",
			search: {
				...search,
				codigo: code,
				nombre: el("name").value.trim().split(/\s+/)[0],
				email: el("email").value.trim(),
				pago: pay,
				cuotas: pay === "card" ? Number(installments) : undefined,
			},
		});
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
								hash: "reservar",
							})
						}
					/>
					<H1 className="mt-8">Completá tus datos</H1>
					<Split className="mt-8">
						{/* Phones and tablets: one line with the trip and total, so the form starts in the first screen. */}
						<details className="group -mt-4 rounded-lg bg-card shadow-[inset_0_0_0_1px_var(--line)] lg:hidden">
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
									className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
									aria-hidden
								/>
							</summary>
							<div className="p-1 pt-0">{summary}</div>
						</details>
						<form
							className="flex min-w-0 flex-col gap-12"
							noValidate
							onSubmit={submit}
						>
							<Alert>
								<Clock />
								<AlertTitle>
									Te guardamos los lugares por {AGENCY.policy.holdMinutes}{" "}
									minutos
								</AlertTitle>
								<AlertDescription>
									Si no terminás antes, se liberan para otras personas.
								</AlertDescription>
							</Alert>
							<section aria-labelledby="v1-h" className="flex flex-col gap-6">
								<H3 id="v1-h">Viajero principal</H3>
								<FieldGroup className="grid grid-cols-1 gap-6 md:grid-cols-2">
									<TextField
										label="Nombre y apellido"
										name="name"
										autoComplete="name"
										error={errors.name}
										className="md:col-span-2"
									/>
									<TextField
										label="Email"
										name="email"
										type="email"
										autoComplete="email"
										error={errors.email}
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
							<section aria-labelledby="pay-h" className="flex flex-col gap-6">
								<H3 id="pay-h">Pago</H3>
								<PaymentOptions
									value={pay}
									onChange={setPay}
									details={{
										card: (
											<Field>
												<FieldLabel id={`${id}-cuotas`}>Cuotas</FieldLabel>
												<Select
													items={installmentItems}
													value={installments}
													onValueChange={(v) =>
														v && setInstallments(v as string)
													}
												>
													<SelectTrigger
														aria-labelledby={`${id}-cuotas`}
														className="w-full"
													>
														<SelectValue />
													</SelectTrigger>
													<SelectContent>
														{installmentItems.map((x) => (
															<SelectItem key={x.value} value={x.value}>
																{x.label}
															</SelectItem>
														))}
													</SelectContent>
												</Select>
											</Field>
										),
										transfer: (
											<p className="text-small text-muted-foreground">
												Te mandamos los datos de la cuenta por email.
											</p>
										),
									}}
								/>
							</section>
							<div className="flex flex-col gap-4">
								<Field orientation="horizontal" data-invalid={!!errors.terms}>
									<Checkbox
										id={`${id}-terms`}
										checked={terms}
										onCheckedChange={(v) => setTerms(v === true)}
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
								{/* aria-disabled (not disabled) while busy keeps focus on the button. */}
								<Button
									type="submit"
									size="lg"
									className="w-full"
									aria-busy={busy || undefined}
									aria-disabled={busy || undefined}
								>
									{busy ? <Spinner data-icon="inline-start" /> : null}
									Enviar reserva
									{busy ? null : <ArrowRight data-icon="inline-end" />}
								</Button>
								<p className="text-center text-small text-muted-foreground">
									No se cobra nada hasta que confirmemos la salida.{" "}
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
