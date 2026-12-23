import {
	ArrowRight,
	CalendarDays,
	Check,
	Clock,
	Copy,
	Lock,
	ShieldCheck,
	TriangleAlert,
	Users,
} from "lucide-react";
import { type ReactNode, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Badge, type badgeVariants } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Checkbox } from "#/components/ui/checkbox";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldLabel,
	FieldLegend,
	FieldSet,
	FieldTitle,
} from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Progress } from "#/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "#/components/ui/radio-group";
import { Spinner } from "#/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { cn } from "#/lib/utils";
import { WhatsAppButton } from "./brand";
import { Stepper } from "./forms";
import { Icon, type IconName, WhatsAppIcon } from "./icons";
import {
	type Currency,
	cap,
	formatDate,
	formatDates,
	formatMoney,
	hasRoom,
	plural,
	waHref,
} from "./lib";
import { WfLink } from "./link";
import { RouteArt, TONE, type Tone } from "./tour";

type BadgeVariant = NonNullable<Parameters<typeof badgeVariants>[0]>["variant"];

// Raised panel used by the booking box, waitlist and order summary.
const panel = "gap-6 px-6 shadow-raised";

export function ErrorText(p: { id?: string; children: ReactNode }) {
	return (
		<FieldError id={p.id}>
			<TriangleAlert className="mt-0.5 size-4 shrink-0" />
			{p.children}
		</FieldError>
	);
}

// A reassurance line under the main action (shield / lock + small text).
function Assurance(p: {
	icon?: "shield" | "lock";
	children: ReactNode;
	className?: string;
}) {
	const I = p.icon === "lock" ? Lock : ShieldCheck;
	return (
		<p
			className={cn(
				"-mt-2 flex items-start gap-2 text-small text-muted-foreground",
				p.className,
			)}
		>
			<I className="mt-0.5 size-4 shrink-0 text-lagoon" />
			{p.children}
		</p>
	);
}

// A price headline: "DESDE" label over the amount, with optional note lines.
function PriceHead(p: {
	id: string;
	price: number;
	currency?: Currency;
	note?: string;
	children?: ReactNode;
}) {
	return (
		<div className="flex flex-col gap-1">
			{p.children}
			<h2
				id={p.id}
				className="flex flex-col gap-2 font-display text-h1 tabular-nums"
			>
				<span className="type-label text-muted-foreground">Desde</span>
				{formatMoney(p.price, p.currency)}
			</h2>
			<p className="text-small text-muted-foreground">
				{p.note || "por persona, base doble"}
			</p>
		</div>
	);
}

// ---- Departures ----

export type Departure = {
	id: string;
	date: string;
	endDate?: string;
	price: number;
	status?: "available" | "few" | "guaranteed" | "soldout";
	spotsLeft?: number;
};

function depStatus(d: Departure) {
	if (d.status === "soldout") return "Agotado";
	if (d.status === "guaranteed") return "Salida garantizada";
	if (d.status === "few")
		return d.spotsLeft === 1
			? "Queda 1 lugar"
			: `Quedan ${d.spotsLeft} lugares`;
	return "Lugares disponibles";
}

// Choice card: FieldLabel wrapping a horizontal Field (shadcn's choice-card pattern).
const choice =
	"w-full has-[>[data-slot=field]]:min-h-16 *:data-[slot=field]:items-center *:data-[slot=field]:gap-4 *:data-[slot=field]:px-4 *:data-[slot=field]:py-3";

export function DeparturePicker(p: {
	departures: Departure[];
	currency?: Currency;
	value?: string | null;
	defaultValue?: string;
	onChange?: (id: string) => void;
	/** Group size: dates without room for it can't be chosen and say why. */
	people?: number;
	label?: string;
	error?: string | null;
	groupRef?: React.Ref<HTMLDivElement>;
	className?: string;
}) {
	const id = useId();
	const errId = `${id}e`;
	const [inner, setInner] = useState<string | null>(p.defaultValue || null);
	const val = p.value !== undefined ? p.value : inner;
	// Long seasons: the first dates, then the rest on request (the chosen one always stays visible).
	const [all, setAll] = useState(false);
	const FIRST = 4;
	const shown = all
		? p.departures
		: p.departures.filter((d, i) => i < FIRST || d.id === val);
	const hidden = p.departures.length - shown.length;
	const pick = (v: string) => {
		if (p.value === undefined) setInner(v);
		p.onChange?.(v);
	};
	return (
		<FieldSet className={cn("gap-2", p.className)} data-invalid={!!p.error}>
			<FieldLegend>{p.label || "Elegí una fecha de salida"}</FieldLegend>
			<RadioGroup
				ref={p.groupRef}
				value={val}
				onValueChange={(v) => pick(v as string)}
				aria-describedby={p.error ? errId : undefined}
				aria-invalid={!!p.error || undefined}
				className="gap-2"
			>
				{shown.map((d) => {
					const sold = d.status === "soldout";
					const full = !sold && !!p.people && !hasRoom(d, p.people);
					const off = sold || full;
					return (
						<FieldLabel
							key={d.id}
							htmlFor={`${id}-${d.id}`}
							className={cn(
								choice,
								off &&
									"has-[>[data-slot=field]]:cursor-not-allowed has-[>[data-slot=field]]:border-dashed has-[>[data-slot=field]]:bg-transparent",
							)}
						>
							<Field orientation="horizontal" data-disabled={off || undefined}>
								<RadioGroupItem
									value={d.id}
									id={`${id}-${d.id}`}
									disabled={off}
								/>
								<FieldContent className="gap-0">
									<FieldTitle
										className={cn(
											"first-letter:uppercase",
											sold && "text-muted-foreground line-through",
										)}
									>
										{formatDates(d.date, d.endDate)}
									</FieldTitle>
									<FieldDescription
										className={cn(
											!full &&
												d.status === "few" &&
												"font-semibold text-brand-text",
											d.status === "guaranteed" && "font-semibold text-lagoon",
										)}
									>
										{depStatus(d)}
										{full ? ` · no alcanza para ${p.people}` : ""}
									</FieldDescription>
								</FieldContent>
								<span className="font-semibold tabular-nums">
									{sold ? (
										<span aria-hidden>—</span>
									) : (
										formatMoney(d.price, p.currency)
									)}
								</span>
							</Field>
						</FieldLabel>
					);
				})}
			</RadioGroup>
			{hidden > 0 ? (
				<Button
					variant="link"
					className="self-start text-small"
					onClick={() => {
						setAll(true);
						// The button goes away: move focus to the first date it revealed.
						const next = p.departures.find(
							(d, i) => i >= FIRST && d.id !== val,
						);
						if (next)
							requestAnimationFrame(() =>
								document.getElementById(`${id}-${next.id}`)?.focus(),
							);
					}}
				>
					Ver {hidden} {hidden === 1 ? "fecha más" : "fechas más"}
				</Button>
			) : null}
			{p.error ? <ErrorText id={errId}>{p.error}</ErrorText> : null}
		</FieldSet>
	);
}

// ---- Booking panel ----

export type Reservation = {
	departure: Departure;
	adults: number;
	children: number;
	total: number;
};
export type BookingPanelProps = {
	priceFrom: number;
	currency?: Currency;
	priceNote?: string;
	installments?: number;
	departures: Departure[];
	/** Departure to start with (e.g. the one the search card showed); ignored if it has no room. */
	defaultDeparture?: string;
	childPrice?: number;
	maxGuests?: number;
	defaultAdults?: number;
	tourName?: string;
	whatsapp?: string;
	cta?: string;
	assurance?: string;
	onReserve?: (r: Reservation) => undefined | Promise<unknown>;
	// Waitlist props, used when every departure is sold out.
	months?: { value: string; label: string }[];
	waitingCount?: number;
	alternativesHref?: string;
	onJoin?: WaitlistPanelProps["onJoin"];
	challenge?: React.ReactNode;
	className?: string;
};

// When every departure is sold out the booking box becomes the waitlist (never a dead "Reservar").
export function BookingPanel(p: BookingPanelProps) {
	const allSold =
		p.departures.length > 0 &&
		p.departures.every((d) => d.status === "soldout");
	return allSold ? <WaitlistPanel {...p} /> : <BookingPanelInner {...p} />;
}

function SumRow(p: { label: string; value: string }) {
	return (
		<div className="flex items-baseline justify-between gap-3 text-small text-muted-foreground tabular-nums">
			<dt>{p.label}</dt>
			<dd>{p.value}</dd>
		</div>
	);
}

function BookingPanelInner(p: BookingPanelProps) {
	const deps = p.departures;
	const [adults, setAdults] = useState(
		Math.min(p.defaultAdults || 2, p.maxGuests || 10),
	);
	const [depId, setDepId] = useState<string | null>(() => {
		const first = deps.find((x) => x.id === p.defaultDeparture);
		return first && hasRoom(first, adults) ? first.id : null;
	});
	const [children, setChildren] = useState(0);
	const [err, setErr] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const groupRef = useRef<HTMLDivElement>(null);
	const headId = useId();
	const d = deps.find((x) => x.id === depId);
	const cap = d?.spotsLeft
		? Math.min(d.spotsLeft, p.maxGuests || 99)
		: p.maxGuests || 10;
	const unit = d ? d.price : p.priceFrom;
	const childUnit = p.childPrice ?? unit;
	const total = unit * adults + childUnit * children;
	const money = (n: number) => formatMoney(n, p.currency);
	function pick(id: string) {
		// Dates without room for the group are disabled, so the group never has to shrink here.
		setDepId(id);
		setErr(null);
	}
	function reserve() {
		if (busy) return;
		if (!d) {
			setErr("Elegí una fecha para continuar.");
			groupRef.current
				?.querySelector<HTMLElement>("[role=radio]:not([data-disabled])")
				?.focus();
			return;
		}
		const r = p.onReserve?.({ departure: d, adults, children, total });
		if (r?.then) {
			setBusy(true);
			r.finally(() => setBusy(false));
		}
	}
	return (
		<section aria-labelledby={headId} className={p.className}>
			<Card className={panel}>
				<PriceHead
					id={headId}
					price={p.priceFrom}
					currency={p.currency}
					note={p.priceNote}
				/>
				{p.installments ? (
					<p className="-mt-5 text-small font-semibold text-lagoon">
						Hasta {p.installments} cuotas sin recargo
					</p>
				) : null}
				<DeparturePicker
					departures={deps}
					currency={p.currency}
					value={depId}
					onChange={pick}
					people={adults + children}
					error={err}
					groupRef={groupRef}
				/>
				<div className="flex flex-col border-y py-1">
					<Stepper
						label="Adultos"
						hint="12 años o más"
						unit="adulto"
						min={1}
						max={cap - children}
						value={adults}
						onChange={setAdults}
					/>
					<Stepper
						label="Menores"
						hint="De 2 a 11 años"
						unit="menor"
						min={0}
						max={cap - adults}
						value={children}
						onChange={setChildren}
					/>
					{adults + children >= cap ? (
						<p
							className="pb-3 text-small text-muted-foreground"
							aria-live="polite"
						>
							{d?.spotsLeft
								? `Quedan ${cap} lugares en esta salida.`
								: `Para grupos de más de ${cap} personas, escribinos.`}
						</p>
					) : null}
				</div>
				<dl className="flex flex-col gap-2">
					<SumRow
						label={`${plural(adults, "adulto", "adultos")} × ${money(unit)}`}
						value={money(unit * adults)}
					/>
					{children ? (
						<SumRow
							label={`${plural(children, "menor", "menores")} × ${money(childUnit)}`}
							value={money(childUnit * children)}
						/>
					) : null}
					<div className="mt-2 flex items-baseline justify-between gap-3 border-t border-dashed border-line-strong pt-3 font-semibold tabular-nums">
						<dt>{d ? "Total" : "Total estimado"}</dt>
						<dd className="font-display text-h2">{money(total)}</dd>
					</div>
				</dl>
				<div className="flex flex-col gap-3">
					{/* aria-disabled (not disabled) while busy keeps focus on the button. */}
					<Button
						size="lg"
						className="w-full"
						onClick={reserve}
						aria-busy={busy || undefined}
						aria-disabled={busy || undefined}
					>
						{busy ? <Spinner data-icon="inline-start" /> : null}
						{p.cta || "Reservar"}
						{busy ? null : <ArrowRight data-icon="inline-end" />}
					</Button>
					{p.whatsapp ? (
						<WhatsAppButton
							phone={p.whatsapp}
							block
							message={`Hola, quiero consultar por ${p.tourName || "este tour"}${d ? ` (salida ${formatDate(d.date)})` : ""}.`}
						/>
					) : null}
				</div>
				<Assurance>
					{p.assurance ||
						"Reservás sin pagar. Te confirmamos en menos de 24 h."}
				</Assurance>
			</Card>
		</section>
	);
}

// ---- Waitlist ----

export type WaitlistPanelProps = {
	priceFrom: number;
	currency?: Currency;
	priceNote?: string;
	tourName?: string;
	whatsapp?: string;
	months?: { value: string; label: string }[];
	waitingCount?: number;
	alternativesHref?: string;
	message?: string;
	onJoin?: (d: {
		email: string;
		whatsapp: string | null;
		months: string[];
	}) => undefined | Promise<unknown>;
	/** Shown above the button: the bot check, when the page uses one. */
	challenge?: React.ReactNode;
	className?: string;
};

export function WaitlistPanel(p: WaitlistPanelProps) {
	const [done, setDone] = useState(false);
	const [err, setErr] = useState<{
		email?: string;
		tel?: string;
		form?: string;
	}>({});
	const [busy, setBusy] = useState(false);
	const [wa, setWa] = useState(false);
	const [months, setMonths] = useState<string[]>([]);
	const [sentTo, setSentTo] = useState("");
	const headId = useId();
	const id = useId();
	function submit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (busy) return;
		const f = e.currentTarget;
		const field = (n: string) =>
			f.elements.namedItem(n) as HTMLInputElement | null;
		const email = field("email")?.value.trim() || "";
		const tel = wa ? field("tel")?.value.trim() || "" : "";
		const next: typeof err = {};
		if (!/^\S+@\S+\.\S+$/.test(email))
			next.email = "Revisá el email: debe tener el formato nombre@dominio.com.";
		if (wa && tel.replace(/\D/g, "").length < 8)
			next.tel =
				"Escribí tu celular con código de país, por ejemplo +598 99 123 456.";
		setErr(next);
		const first = Object.keys(next)[0];
		if (first) {
			field(first)?.focus();
			return;
		}
		const finish = () => {
			setBusy(false);
			setSentTo(email);
			setDone(true);
		};
		const r = p.onJoin?.({ email, whatsapp: wa ? tel : null, months });
		if (r?.then) {
			setBusy(true);
			r.then(finish, () => {
				setBusy(false);
				setErr({
					form: "No pudimos anotarte. Probá de nuevo en unos minutos.",
				});
			});
		} else finish();
	}
	return (
		<section aria-labelledby={headId} className={p.className}>
			<Card className={panel}>
				<PriceHead
					id={headId}
					price={p.priceFrom}
					currency={p.currency}
					note={p.priceNote}
				>
					<div className="mb-2">
						<Badge variant="outline">Agotado</Badge>
					</div>
				</PriceHead>
				{done ? (
					<div className="flex flex-col gap-3" role="status">
						<Alert variant="success">
							<Check />
							<AlertTitle>Listo, te anotamos</AlertTitle>
							<AlertDescription>
								Te avisamos a {sentTo} apenas se libere un lugar o abramos una
								fecha nueva.
							</AlertDescription>
						</Alert>
						{p.alternativesHref ? (
							<Button
								variant="outline"
								className="w-full"
								nativeButton={false}
								render={<WfLink href={p.alternativesHref} />}
							>
								Ver salidas parecidas
								<ArrowRight data-icon="inline-end" />
							</Button>
						) : null}
					</div>
				) : (
					<form
						method="post"
						className="flex flex-col gap-6"
						noValidate
						onSubmit={submit}
					>
						<p>
							{p.message ||
								"Todas las fechas están completas. Dejanos tu email y te avisamos si se libera un lugar o abrimos una salida nueva."}
						</p>
						<Field data-invalid={!!err.email}>
							<FieldLabel htmlFor={`${id}-email`}>Email</FieldLabel>
							<Input
								id={`${id}-email`}
								name="email"
								type="email"
								autoComplete="email"
								aria-invalid={!!err.email || undefined}
								aria-describedby={err.email ? `${id}-email-e` : undefined}
							/>
							{err.email ? (
								<ErrorText id={`${id}-email-e`}>{err.email}</ErrorText>
							) : null}
						</Field>
						{p.months ? (
							<Field>
								<FieldLabel
									id={`${id}-months`}
									className="w-full justify-between"
								>
									¿Cuándo te sirve?
									<span className="font-normal text-muted-foreground">
										Opcional
									</span>
								</FieldLabel>
								<ToggleGroup
									variant="chip"
									multiple
									aria-labelledby={`${id}-months`}
									className="flex-wrap"
									value={months}
									onValueChange={setMonths}
								>
									{p.months.map((m) => (
										<ToggleGroupItem key={m.value} value={m.value}>
											{months.includes(m.value) ? <Check /> : null}
											{m.label}
										</ToggleGroupItem>
									))}
								</ToggleGroup>
							</Field>
						) : null}
						<Field orientation="horizontal">
							<Checkbox
								id={`${id}-wa`}
								checked={wa}
								onCheckedChange={(v) => setWa(v === true)}
							/>
							<FieldLabel
								htmlFor={`${id}-wa`}
								className="text-body font-normal"
							>
								Avisarme también por WhatsApp
							</FieldLabel>
						</Field>
						{wa ? (
							<Field data-invalid={!!err.tel}>
								<FieldLabel htmlFor={`${id}-tel`}>Celular</FieldLabel>
								<Input
									id={`${id}-tel`}
									name="tel"
									type="tel"
									inputMode="tel"
									autoComplete="tel"
									placeholder="+598 99 123 456"
									aria-invalid={!!err.tel || undefined}
									aria-describedby={err.tel ? `${id}-tel-e` : undefined}
								/>
								{err.tel ? (
									<ErrorText id={`${id}-tel-e`}>{err.tel}</ErrorText>
								) : null}
							</Field>
						) : null}
						{err.form ? (
							<Alert variant="destructive">
								<TriangleAlert />
								<AlertDescription>{err.form}</AlertDescription>
							</Alert>
						) : null}
						{p.challenge}
						<div className="flex flex-col gap-3">
							<Button
								type="submit"
								size="lg"
								className="w-full"
								aria-busy={busy || undefined}
								aria-disabled={busy || undefined}
							>
								{busy ? <Spinner data-icon="inline-start" /> : null}
								Avisame
							</Button>
							{p.whatsapp ? (
								<WhatsAppButton
									phone={p.whatsapp}
									block
									message={`Hola, quiero saber si se libera un lugar en ${p.tourName || "este tour"}.`}
								/>
							) : null}
						</div>
						<Assurance>
							{p.waitingCount
								? `${p.waitingCount === 1 ? "1 persona ya está" : `${p.waitingCount} personas ya están`} en la lista. Un solo aviso por fecha, sin spam.`
								: "Un solo aviso por fecha, sin spam."}
						</Assurance>
					</form>
				)}
			</Card>
		</section>
	);
}

/** "Vie 8 ene · Garantizada": a departure's date and status, for tight spots (sticky bar, title row). */
export function DepartureLine(p: { departure: Departure; className?: string }) {
	const d = p.departure;
	const status =
		d.status === "guaranteed"
			? { text: "Garantizada", cls: "text-lagoon" }
			: d.status === "few"
				? {
						text:
							d.spotsLeft === 1
								? "Queda 1 lugar"
								: `Quedan ${d.spotsLeft} lugares`,
						cls: "text-brand-text",
					}
				: null;
	return (
		<span className={cn("text-small", p.className)}>
			<span className="sr-only">Próxima salida: </span>
			<span className="font-semibold">{cap(formatDate(d.date))}</span>
			{status ? (
				<span className={cn("font-semibold", status.cls)}>
					{" "}
					· {status.text}
				</span>
			) : null}
		</span>
	);
}

// ---- Sticky bar (phones and tablets) ----

export function StickyBookingBar(p: {
	priceFrom: number;
	currency?: Currency;
	/** The date to lead with: shows its status and its own price instead of "desde". */
	departure?: Departure;
	note?: string;
	cta?: { label: string; href?: string; onClick?: () => void };
	whatsapp?: string;
	message?: string;
	fixed?: boolean;
	hideOnDesktop?: boolean;
	/** Slides it down out of the way (and out of the tab order), e.g. while the full booking box shows. */
	hidden?: boolean;
	className?: string;
}) {
	const cta = p.cta || { label: "Ver fechas", href: "#reservar" };
	return (
		<section
			aria-label="Reserva rápida"
			inert={p.hidden}
			className={cn(
				"transition-[translate] duration-200 ease-wf motion-reduce:transition-none",
				p.hidden && "translate-y-full",
				"flex items-center justify-between gap-3 border-t bg-card px-(--gutter-page) py-3 shadow-[0_-8px_24px_-16px_rgb(22_19_15/0.35)]",
				p.fixed !== false &&
					"fixed inset-x-0 bottom-0 z-45 pb-[max(--spacing(3),env(safe-area-inset-bottom))]",
				p.hideOnDesktop !== false && "lg:hidden",
				p.className,
			)}
		>
			{p.departure ? (
				<div className="flex min-w-0 flex-col gap-0.5">
					<DepartureLine departure={p.departure} className="max-sm:text-xs" />
					<span className="font-display text-h3 whitespace-nowrap tabular-nums">
						{formatMoney(p.departure.price, p.currency)}
						<span className="font-sans text-small tracking-normal text-muted-foreground">
							{/* Narrow phones: "/persona" keeps the price on one line; screen readers still hear "por persona". */}
							<span className="max-sm:sr-only"> por persona</span>
							<span className="hidden max-sm:inline" aria-hidden="true">
								{" "}
								/persona
							</span>
						</span>
					</span>
				</div>
			) : (
				<div className="flex min-w-0 flex-col gap-1">
					<span className="type-label text-muted-foreground">
						Desde ·{" "}
						{p.note ? (
							p.note
						) : (
							<>
								{/* Narrow phones: "p/p" keeps the label on one line; screen readers still hear "por persona". */}
								<span className="max-sm:sr-only">por persona</span>
								<span className="hidden max-sm:inline" aria-hidden="true">
									p/p
								</span>
							</>
						)}
					</span>
					<span className="font-display text-h3 whitespace-nowrap tabular-nums">
						{formatMoney(p.priceFrom, p.currency)}
					</span>
				</div>
			)}
			<div className="flex shrink-0 items-center gap-2">
				{p.whatsapp ? (
					<Button
						variant="whatsapp"
						size="icon-lg"
						nativeButton={false}
						aria-label="Consultar por WhatsApp (se abre en una pestaña nueva)"
						render={
							<a
								href={waHref(p.whatsapp, p.message)}
								target="_blank"
								rel="noopener noreferrer"
							/>
						}
					>
						<WhatsAppIcon className="size-6" />
					</Button>
				) : null}
				{cta.href ? (
					<Button
						nativeButton={false}
						render={<WfLink href={cta.href} />}
						onClick={cta.onClick}
					>
						{cta.label}
						<ArrowRight data-icon="inline-end" className="max-sm:hidden" />
					</Button>
				) : (
					<Button onClick={cta.onClick}>
						{cta.label}
						<ArrowRight data-icon="inline-end" className="max-sm:hidden" />
					</Button>
				)}
			</div>
		</section>
	);
}

// ---- Checkout steps ----

export function CheckoutSteps(p: {
	steps: string[];
	current: number;
	onStepClick?: (i: number) => void;
	label?: string;
	className?: string;
}) {
	const { steps, current: cur } = p;
	return (
		<nav
			className={cn("@container", p.className)}
			aria-label={p.label || "Progreso de la reserva"}
		>
			{/* Narrow containers: "Paso 2 de 3" + current step + progress bar */}
			<div className="flex flex-col gap-2 @min-[560px]:hidden">
				<span className="type-label text-muted-foreground">
					Paso {cur + 1} de {steps.length}
				</span>
				<span className="font-display text-h3" aria-current="step">
					{steps[cur]}
				</span>
				<Progress
					value={((cur + 1) / steps.length) * 100}
					aria-hidden
					className="**:data-[slot=progress-indicator]:bg-foreground"
				/>
			</div>
			<ol className="hidden @min-[560px]:flex">
				{steps.map((s, i) => {
					const state = i < cur ? "done" : i === cur ? "current" : "todo";
					const text = (
						<>
							{s}
							{state === "done" ? (
								<span className="sr-only"> (completado)</span>
							) : null}
						</>
					);
					return (
						<li
							key={s}
							aria-current={state === "current" ? "step" : undefined}
							className={cn(
								"relative flex flex-1 items-center gap-3 text-small font-medium text-muted-foreground not-first:pl-3 last:flex-none",
								// Connector to the next step: dashed to go, solid lagoon when done.
								"not-last:after:mr-3 not-last:after:h-0 not-last:after:flex-1 not-last:after:border-t-2 not-last:after:border-dashed not-last:after:border-line-strong not-last:after:opacity-40",
								state === "done" &&
									"text-foreground not-last:after:border-solid not-last:after:border-lagoon not-last:after:opacity-100",
								state === "current" && "font-semibold text-foreground",
							)}
						>
							<span
								aria-hidden
								className={cn(
									"grid size-8 shrink-0 place-items-center rounded-full text-small font-semibold shadow-[inset_0_0_0_1.5px_var(--ink-muted)]",
									state === "done" && "bg-lagoon text-on-lagoon shadow-none",
									state === "current" &&
										"bg-foreground text-background shadow-[0_0_0_4px_var(--paper),0_0_0_6px_var(--ink)]",
								)}
							>
								{state === "done" ? (
									<Check className="size-4" strokeWidth={2.5} />
								) : (
									i + 1
								)}
							</span>
							{state === "done" && p.onStepClick ? (
								<Button
									variant="link"
									className="font-medium whitespace-nowrap"
									onClick={() => p.onStepClick?.(i)}
								>
									{text}
								</Button>
							) : (
								<span className="whitespace-nowrap">{text}</span>
							)}
						</li>
					);
				})}
			</ol>
		</nav>
	);
}

// ---- Payment options ----

export type PaymentOption = {
	id: string;
	label: string;
	detail?: string;
	icon?: IconName;
};
export const PAYMENT_OPTIONS: PaymentOption[] = [
	{
		id: "card",
		icon: "card",
		label: "Tarjeta de crédito o débito",
		detail: "Visa, Mastercard, OCA, American Express",
	},
	{
		id: "mercadopago",
		icon: "wallet",
		label: "Mercado Pago",
		detail: "Con tu cuenta, saldo o tarjetas guardadas",
	},
	{
		id: "transfer",
		icon: "bank",
		label: "Transferencia bancaria",
		detail: "Confirmamos en 24 h hábiles",
	},
	{
		id: "cash",
		icon: "store",
		label: "Efectivo en Abitab o Redpagos",
		detail: "Te enviamos un código. Tenés 48 h para pagar",
	},
];

export function PaymentOptions(p: {
	options?: PaymentOption[];
	value?: string | null;
	defaultValue?: string;
	onChange?: (id: string) => void;
	details?: Record<string, ReactNode>;
	label?: string;
	error?: string;
	className?: string;
}) {
	const id = useId();
	const errId = `${id}e`;
	const [inner, setInner] = useState<string | null>(p.defaultValue || null);
	const val = p.value !== undefined ? p.value : inner;
	const pick = (v: string) => {
		if (p.value === undefined) setInner(v);
		p.onChange?.(v);
	};
	return (
		<FieldSet className={cn("gap-2", p.className)} data-invalid={!!p.error}>
			<FieldLegend>{p.label || "¿Cómo querés pagar?"}</FieldLegend>
			<RadioGroup
				value={val}
				onValueChange={(v) => pick(v as string)}
				aria-describedby={p.error ? errId : undefined}
				aria-invalid={!!p.error || undefined}
				className="gap-2"
			>
				{(p.options || PAYMENT_OPTIONS).map((o) => {
					const extra = val === o.id ? p.details?.[o.id] : null;
					return (
						<div key={o.id} className="group/pay">
							<FieldLabel
								htmlFor={`${id}-${o.id}`}
								className={cn(
									choice,
									// With extra content, the card and its panel read as one bordered block.
									extra &&
										"has-[>[data-slot=field]]:rounded-b-none has-[>[data-slot=field]]:border-b-line",
								)}
							>
								<Field orientation="horizontal">
									<RadioGroupItem value={o.id} id={`${id}-${o.id}`} />
									<Icon
										name={o.icon || "card"}
										className="size-6 shrink-0 text-muted-foreground"
									/>
									<FieldContent className="gap-0">
										<FieldTitle>{o.label}</FieldTitle>
										{o.detail ? (
											<FieldDescription>{o.detail}</FieldDescription>
										) : null}
									</FieldContent>
								</Field>
							</FieldLabel>
							{extra ? (
								<div className="rounded-b-md border-[1.5px] border-t-0 border-foreground bg-card p-4 shadow-[inset_1px_0_0_var(--ink),inset_-1px_0_0_var(--ink),inset_0_-1px_0_var(--ink)]">
									{extra}
								</div>
							) : null}
						</div>
					);
				})}
			</RadioGroup>
			{p.error ? <ErrorText id={errId}>{p.error}</ErrorText> : null}
		</FieldSet>
	);
}

// ---- Order summary (checkout aside) ----

// Ticket perforation: a dashed line with half-circle notches cut into both edges.
function Perforation(p: { className?: string }) {
	const notch =
		"absolute -top-[13px] size-6 rounded-full bg-background shadow-[inset_0_0_0_1px_var(--line)]";
	return (
		<div
			aria-hidden
			className={cn(
				"relative h-0 border-t-2 border-dashed border-line-strong",
				p.className,
			)}
		>
			<span className={cn(notch, "-left-3 [clip-path:inset(0_0_0_50%)]")} />
			<span className={cn(notch, "-right-3 [clip-path:inset(0_50%_0_0)]")} />
		</div>
	);
}

function Thumb(p: {
	image?: string;
	title: string;
	tone?: Tone;
	past?: boolean;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"relative shrink-0 overflow-hidden [&_svg]:[stroke-dasharray:4_14] [&_svg_path]:stroke-[6px]",
				TONE[p.tone || "brand"],
				p.className,
			)}
		>
			{p.image ? (
				<img
					src={p.image}
					alt=""
					className={cn(
						"absolute inset-0 size-full object-cover",
						p.past && "opacity-45",
					)}
				/>
			) : (
				<div className={cn("absolute inset-0", p.past && "opacity-45")}>
					<RouteArt title={p.title} />
				</div>
			)}
		</div>
	);
}

export function OrderSummary(p: {
	title: string;
	place?: string;
	image?: string;
	tone?: Tone;
	rows?: { label: string; value: ReactNode; icon?: IconName }[];
	lines?: { label: string; amount: number }[];
	total: number;
	currency?: Currency;
	note?: string;
	className?: string;
}) {
	const headId = useId();
	const money = (n: number) => formatMoney(n, p.currency);
	return (
		<section aria-labelledby={headId} className={p.className}>
			<Card className={"gap-4 px-6 shadow-raised"}>
				<div className="flex items-center gap-4">
					<Thumb
						image={p.image}
						title={p.title}
						tone={p.tone}
						className="size-16 rounded-md"
					/>
					<div>
						{p.place ? (
							<span className="type-label text-muted-foreground">
								{p.place}
							</span>
						) : null}
						<h2 id={headId} className="mt-1 font-display text-h3">
							{p.title}
						</h2>
					</div>
				</div>
				{p.rows ? (
					<dl className="flex flex-col gap-2 border-t pt-4">
						{p.rows.map((r) => (
							<div
								key={r.label}
								className="flex justify-between gap-3 text-small"
							>
								<dt className="flex items-center gap-2 text-muted-foreground">
									{r.icon ? <Icon name={r.icon} className="size-4" /> : null}
									{r.label}
								</dt>
								<dd className="text-right font-semibold first-letter:uppercase">
									{r.value}
								</dd>
							</div>
						))}
					</dl>
				) : null}
				{p.lines ? (
					<dl className="flex flex-col gap-2">
						{p.lines.map((l) => (
							<SumRow key={l.label} label={l.label} value={money(l.amount)} />
						))}
					</dl>
				) : null}
				<Perforation className="-mx-6 my-1" />
				<div className="flex items-baseline justify-between font-semibold">
					<span>Total</span>
					<span className="font-display text-h2 tabular-nums">
						{money(p.total)}
					</span>
				</div>
				{p.note ? (
					<Assurance icon="lock" className="mt-0">
						{p.note}
					</Assurance>
				) : null}
			</Card>
		</section>
	);
}

// ---- Ticket (confirmation) ----

export function TicketStub(p: {
	title: string;
	from: string;
	to: string;
	details?: { label: string; value: ReactNode }[];
	total: number;
	currency?: Currency;
	status?: string;
	statusTone?: BadgeVariant;
	code?: string;
	className?: string;
}) {
	const notch =
		"absolute size-6 rounded-full bg-background shadow-[inset_0_0_0_1px_var(--line)]";
	return (
		<section
			className={cn("@container", p.className)}
			aria-label="Resumen de la reserva"
		>
			<Card className="grid grid-cols-1 gap-0 py-0 shadow-raised @min-[600px]:grid-cols-[1fr_auto]">
				<div className="flex flex-col gap-4 p-6 @min-[600px]:pr-8">
					<span className="type-label text-muted-foreground">{p.title}</span>
					<div className="flex items-center gap-3">
						<span className="font-display text-[40px] leading-none font-extrabold tracking-[-0.03em]">
							{p.from}
						</span>
						<span
							aria-hidden
							className="relative h-0 min-w-12 flex-1 border-t-2 border-dashed border-line-strong after:absolute after:-top-[7px] after:left-1/2 after:-ml-1.5 after:size-3 after:rounded-full after:bg-brand"
						/>
						<span className="font-display text-[40px] leading-none font-extrabold tracking-[-0.03em]">
							{p.to}
						</span>
					</div>
					<dl className="grid grid-cols-[repeat(2,auto)] justify-start gap-x-6 gap-y-2 @min-[600px]:grid-cols-[repeat(3,auto)]">
						{(p.details || []).map((r) => (
							<div key={r.label}>
								<dt className="type-label text-muted-foreground">{r.label}</dt>
								<dd className="font-semibold whitespace-nowrap">{r.value}</dd>
							</div>
						))}
					</dl>
				</div>
				{/* Tear-off stub: dashed edge with notches, on the side (wide) or below (narrow) */}
				<div className="relative flex min-w-44 flex-col justify-between gap-4 border-t-2 border-dashed border-line-strong p-6 @min-[600px]:border-t-0 @min-[600px]:border-l-2">
					<span
						aria-hidden
						className={cn(
							notch,
							"-top-[13px] -left-3 [clip-path:inset(0_0_0_50%)] @min-[600px]:-top-3 @min-[600px]:-left-[13px] @min-[600px]:[clip-path:inset(50%_0_0_0)]",
						)}
					/>
					<span
						aria-hidden
						className={cn(
							notch,
							"-top-[13px] -right-3 [clip-path:inset(0_50%_0_0)] @min-[600px]:top-auto @min-[600px]:right-auto @min-[600px]:-bottom-3 @min-[600px]:-left-[13px] @min-[600px]:[clip-path:inset(0_0_50%_0)]",
						)}
					/>
					{/* The code is what people quote on WhatsApp or at the meeting point: big and copyable. */}
					{p.code ? (
						<div>
							<div className="type-label text-muted-foreground">Código</div>
							<div className="flex items-center gap-1">
								<span className="font-display text-h2 tracking-wide whitespace-nowrap">
									{p.code}
								</span>
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label="Copiar código"
									onClick={() =>
										// Clipboard can be blocked (permissions, embedded views): then show the code instead.
										(navigator.clipboard
											? navigator.clipboard.writeText(p.code || "")
											: Promise.reject()
										)
											.then(() => toast("Código copiado"))
											.catch(() => toast(`Tu código es ${p.code}`))
									}
								>
									<Copy />
								</Button>
							</div>
						</div>
					) : null}
					<div>
						<div className="type-label text-muted-foreground">Total</div>
						<div className="font-display text-h3 tabular-nums">
							{formatMoney(p.total, p.currency)}
						</div>
					</div>
					{p.status ? (
						<Badge variant={p.statusTone || "lagoon"} className="self-start">
							<span data-slot="badge-dot" />
							{p.status}
						</Badge>
					) : null}
				</div>
			</Card>
		</section>
	);
}

// ---- Trips (Mis viajes) ----

export function TripCard(p: {
	title: string;
	href?: string;
	place?: string;
	code?: string;
	tone?: Tone;
	image?: string;
	dates?: string;
	travellers?: string;
	countdown?: string;
	status?: string;
	statusTone?: BadgeVariant;
	note?: string;
	noteTone?: "alert";
	past?: boolean;
	actions?: ReactNode;
	className?: string;
}) {
	// Phones: thumb beside status + title; facts, note and actions use the full width.
	return (
		<Card
			role="article"
			className={cn(
				"grid grid-cols-[72px_minmax(0,1fr)] gap-x-4 gap-y-2 p-4 md:grid-cols-[120px_minmax(0,1fr)] md:gap-x-6",
				p.className,
			)}
		>
			<Thumb
				image={p.image}
				title={p.title}
				tone={p.tone}
				past={p.past}
				className="row-span-2 aspect-square self-start rounded-[calc(var(--radius-lg)-var(--spacing)*4)] md:row-span-6"
			/>
			<div className="col-start-2 flex flex-wrap items-center justify-between gap-2">
				<span className="type-label text-muted-foreground">
					{[p.place, p.code].filter(Boolean).join(" · ")}
				</span>
				{p.status ? (
					<Badge variant={p.statusTone || "lagoon"}>
						<span data-slot="badge-dot" />
						{p.status}
					</Badge>
				) : null}
			</div>
			<h3 className="col-start-2 font-display text-h3">
				{p.href ? (
					<WfLink
						href={p.href}
						className="rounded-sm text-inherit no-underline hover:underline hover:underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
					>
						{p.title}
					</WfLink>
				) : (
					p.title
				)}
			</h3>
			<ul className="col-span-2 flex flex-wrap gap-x-6 gap-y-2 text-small text-muted-foreground md:col-span-1 md:col-start-2">
				{p.dates ? (
					<li className="flex items-center gap-2">
						<CalendarDays className="size-4" aria-hidden />
						{p.dates}
					</li>
				) : null}
				{p.travellers ? (
					<li className="flex items-center gap-2">
						<Users className="size-4" aria-hidden />
						{p.travellers}
					</li>
				) : null}
				{p.countdown ? (
					<li className="flex items-center gap-2">
						<Clock className="size-4" aria-hidden />
						{p.countdown}
					</li>
				) : null}
			</ul>
			{p.note ? (
				<p
					className={cn(
						"col-span-2 flex gap-2 text-small text-muted-foreground md:col-span-1 md:col-start-2",
						p.noteTone === "alert" && "font-semibold text-brand-text",
					)}
				>
					{p.noteTone === "alert" ? (
						<TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
					) : null}
					<span>{p.note}</span>
				</p>
			) : null}
			{p.actions ? (
				<div className="col-span-2 mt-2 flex flex-wrap gap-2 max-md:*:flex-1 md:col-span-1 md:col-start-2">
					{p.actions}
				</div>
			) : null}
		</Card>
	);
}

// Wraps placeholders in one polite status so screen readers hear "Cargando…" once, not every bar.
export function SkeletonGroup(p: {
	children: ReactNode;
	label?: string;
	className?: string;
}) {
	return (
		<div className={p.className} role="status" aria-busy>
			<span className="sr-only">{p.label || "Cargando…"}</span>
			{p.children}
		</div>
	);
}
