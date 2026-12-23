import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import {
	cap,
	formatDate,
	formatMoney,
	normalize,
	plural,
} from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import {
	type AdminBooking,
	removeFromWaitlist,
	setBookingStatus,
	type WaitlistEntry,
} from "#/server/admin";
import {
	Confirm,
	ContactActions,
	deadline,
	PageHeader,
	people,
	SearchBox,
} from "./parts";

// Mercado Pago's payment types, and "manual" for one staff marked as paid.
const PAY: Record<string, string> = {
	credit_card: "Tarjeta de crédito",
	debit_card: "Tarjeta de débito",
	prepaid_card: "Tarjeta prepaga",
	account_money: "Saldo de Mercado Pago",
	ticket: "Abitab / Redpagos",
	manual: "Marcada a mano",
};

export type View =
	| "waiting"
	| "lapsed"
	| "confirmed"
	| "cancelled"
	| "all"
	| "waitlist";
export const VIEWS: { value: View; label: string }[] = [
	{ value: "waiting", label: "Esperando pago" },
	{ value: "lapsed", label: "Pago vencido" },
	{ value: "confirmed", label: "Pagadas" },
	{ value: "cancelled", label: "Canceladas" },
	{ value: "all", label: "Todas" },
	{ value: "waitlist", label: "Lista de espera" },
];

/** Which view a booking belongs to. A payment that ran out has its own: it needs a decision. */
function viewOf(
	b: AdminBooking,
	now: string,
): Exclude<View, "all" | "waitlist"> {
	if (b.status === "received")
		return (b.holdUntil ?? "") > now ? "waiting" : "lapsed";
	return b.status === "confirmed" ? "confirmed" : "cancelled";
}

/** Code, name (theirs or a companion's), email, phone or tour; accents, case and the phone's spacing don't matter. */
function matches(b: AdminBooking, q: string) {
	const words = normalize(q).split(/\s+/).filter(Boolean);
	const c = b.contact;
	const hay = normalize(
		[
			b.code,
			b.code.replace("-", ""),
			c?.name,
			c?.email,
			...(c?.companions.map((t) => t.name) ?? []),
			b.tourTitle,
		].join(" "),
	);
	const digits = (c?.phone ?? "").replace(/\D/g, "");
	return words.every(
		(w) => hay.includes(w) || (/^\d+$/.test(w) && digits.includes(w)),
	);
}

type Answer = { b: AdminBooking; status: "confirmed" | "cancelled" };

function Status({ b, view }: { b: AdminBooking; view: View }) {
	if (b.paidWithoutSeats)
		return <Badge variant="destructive">Pago sin lugar</Badge>;
	if (view === "confirmed") return <Badge variant="lagoon">Pagada</Badge>;
	if (view === "cancelled")
		return <Badge variant="destructive">Cancelada</Badge>;
	if (view === "lapsed")
		return <Badge variant="destructive">Pago vencido</Badge>;
	return (
		<Badge variant="outline">Paga hasta {deadline(b.holdUntil ?? "")}</Badge>
	);
}

function BookingItem(p: {
	b: AdminBooking;
	view: View;
	busy: boolean;
	onAnswer: (a: Answer) => void;
}) {
	const { b } = p;
	const c = b.contact;
	const message = `Hola${c ? ` ${c.name.split(/\s+/)[0]}` : ""}, te escribimos de ${AGENCY.name} por tu reserva ${b.code} (${b.tourTitle}, ${formatDate(b.date)}).`;
	const companions =
		c?.companions.map((t) => t.name.trim()).filter(Boolean) ?? [];
	return (
		<li
			className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)_auto] ${p.view === "cancelled" ? "text-muted-foreground" : ""}`}
		>
			{/* Who */}
			<div className="flex min-w-0 flex-col items-start gap-1">
				<span className="font-semibold">{c?.name ?? b.code}</span>
				{companions.length ? (
					<span className="text-small text-muted-foreground">
						Con {companions.join(", ")}
					</span>
				) : null}
				<Status b={b} view={p.view} />
			</div>
			{/* What they booked */}
			<div className="flex min-w-0 flex-col gap-0.5 max-lg:col-span-2 max-lg:row-start-2">
				<Link
					to="/admin/tours/$id"
					params={{ id: b.tourId }}
					className="w-fit rounded-sm text-foreground underline decoration-line-strong underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
				>
					{b.tourTitle}
				</Link>
				<span className="text-small">
					{cap(formatDate(b.date))}, {people(b.adults, b.children)}
				</span>
				<span className="text-small text-muted-foreground">
					<span className="font-mono">{b.code}</span>, reservó el{" "}
					{formatDate(b.createdAt.slice(0, 10))}
				</span>
			</div>
			{/* Money */}
			<div className="flex flex-col items-end text-right">
				<span className="font-semibold tabular-nums">
					{formatMoney(b.total)}
				</span>
				{b.payment && !b.paidWithoutSeats ? (
					<span className="text-small text-muted-foreground">
						{PAY[b.payment.method] ?? b.payment.method}
						{b.payment.installments > 1
							? `, ${b.payment.installments} cuotas`
							: ""}
					</span>
				) : null}
			</div>
			{b.paidWithoutSeats ? (
				<p className="col-span-full text-small text-danger">
					Pagó con Mercado Pago cuando ya no había lugar. Ofrecele otra fecha o
					devolvele el pago.
				</p>
			) : null}
			{p.view === "cancelled" ? null : (
				<div className="col-span-full flex flex-wrap items-center gap-2">
					{c ? (
						<ContactActions
							name={c.name}
							email={c.email}
							phone={c.phone}
							subject={`Tu reserva ${b.code}`}
							message={message}
						/>
					) : null}
					<div className="ml-auto flex flex-wrap gap-1">
						<Button
							size="sm"
							variant="ghost"
							disabled={p.busy}
							aria-label={`Cancelar la reserva ${b.code}`}
							onClick={() => p.onAnswer({ b, status: "cancelled" })}
						>
							Cancelar
						</Button>
						{/* Marking it paid by hand would record a cash payment that never happened. */}
						{b.status === "received" && !b.paidWithoutSeats ? (
							<Button
								size="sm"
								variant="secondary"
								disabled={p.busy}
								aria-label={`Marcar pagada la reserva ${b.code}`}
								onClick={() => p.onAnswer({ b, status: "confirmed" })}
							>
								Marcar pagada
							</Button>
						) : null}
					</div>
				</div>
			)}
		</li>
	);
}

export default function AdminBookingsPage({
	bookings,
	waitlist,
	ver,
}: {
	bookings: AdminBooking[];
	waitlist: WaitlistEntry[];
	ver?: View;
}) {
	const router = useRouter();
	const navigate = useNavigate();
	const now = new Date().toISOString();
	const views = bookings.map((b) => viewOf(b, now));
	const count = (v: View) =>
		v === "all"
			? bookings.length
			: v === "waitlist"
				? waitlist.length
				: views.filter((x) => x === v).length;
	const waiting = count("waiting");
	const lapsed = count("lapsed");
	// Paid without seats is a lapsed booking too, but the lead tells it apart (it needs another answer).
	const seatless = bookings.filter((b) => b.paidWithoutSeats).length;
	const unpaid = bookings.filter(
		(b, i) => views[i] === "lapsed" && !b.paidWithoutSeats,
	).length;
	// Open on what needs an answer; everything when nothing does.
	const [initial] = useState<View>(
		waiting ? "waiting" : lapsed ? "lapsed" : "all",
	);
	const view = ver ?? initial;
	const [query, setQuery] = useState("");
	const [asking, setAsking] = useState<Answer | null>(null);
	const [busy, setBusy] = useState<string | null>(null);
	// A search looks through every booking: whoever is calling, you don't know their status yet.
	const shown = bookings
		.map((b, i) => ({ b, v: views[i] }))
		.filter(({ b, v }) =>
			query.trim() ? matches(b, query) : view === "all" || v === view,
		);

	async function answer({ b, status }: Answer) {
		setBusy(b.id);
		try {
			const r = await setBookingStatus({ data: { id: b.id, status } });
			if (r.ok) {
				toast(
					status === "confirmed"
						? `${b.code} marcada como pagada. Le mandamos la confirmación.`
						: `${b.code} cancelada: sus lugares quedaron libres.`,
				);
				await router.invalidate();
			} else
				toast.error("Esa reserva cambió mientras tanto. Recargá la página.");
		} catch (e) {
			toast.error((e as Error).message);
		} finally {
			setBusy(null);
			setAsking(null);
		}
	}

	return (
		<>
			<PageHeader
				title="Reservas"
				lead={
					[
						waiting &&
							`${plural(waiting, "reserva espera", "reservas esperan")} que el viajero pague.`,
						unpaid &&
							`${plural(unpaid, "pago venció", "pagos vencieron")}: escribiles o cancelalas.`,
						seatless &&
							`${plural(seatless, "viajero pagó", "viajeros pagaron")} cuando ya no había lugar.`,
					]
						.filter(Boolean)
						.join(" ") || "Ninguna está esperando un pago."
				}
			/>
			<div className="mt-6 flex flex-col gap-4">
				<SearchBox
					label="Buscar reservas"
					placeholder="Código, nombre, email o teléfono"
					value={query}
					onChange={setQuery}
				/>
				{query.trim() ? (
					<p className="text-small text-muted-foreground" aria-live="polite">
						{shown.length
							? `${plural(shown.length, "reserva encontrada", "reservas encontradas")}, de todos los estados.`
							: "Ninguna reserva coincide. Probá con el código (WF-…) o parte del nombre."}
					</p>
				) : (
					// One line that scrolls sideways on phones, edge to edge.
					<div className="-mx-(--gutter-page) overflow-x-auto px-(--gutter-page) py-1 [scrollbar-width:none]">
						<ToggleGroup
							variant="chip"
							aria-label="Mostrar"
							value={[view]}
							onValueChange={(v) =>
								v[0] &&
								navigate({
									to: "/admin/reservas",
									search: { ver: v[0] as View },
									replace: true,
									resetScroll: false,
								})
							}
						>
							{VIEWS.filter(
								(f) => f.value !== "lapsed" || lapsed || view === "lapsed",
							).map((f) => (
								<ToggleGroupItem key={f.value} value={f.value}>
									{f.label}
									<span className="opacity-70 tabular-nums">
										{count(f.value)}
									</span>
								</ToggleGroupItem>
							))}
						</ToggleGroup>
					</div>
				)}
			</div>
			{view === "waitlist" && !query.trim() ? (
				<Waitlist entries={waitlist} />
			) : shown.length ? (
				<ul className="mt-4 divide-y rounded-lg border bg-card">
					{shown.map(({ b, v }) => (
						<BookingItem
							key={b.id}
							b={b}
							view={v}
							busy={busy === b.id}
							onAnswer={setAsking}
						/>
					))}
				</ul>
			) : query.trim() ? null : (
				<p className="mt-4 rounded-lg border border-dashed p-8 text-center text-muted-foreground">
					{bookings.length
						? "Ninguna con este estado."
						: "Todavía no hay reservas. Cuando alguien reserve, aparece acá."}
				</p>
			)}
			<Confirm
				action={asking}
				busy={!!busy}
				danger={asking?.status === "cancelled"}
				title={(a) =>
					a.status === "confirmed"
						? `¿Marcar ${a.b.code} como pagada?`
						: `¿Cancelar la reserva ${a.b.code}?`
				}
				text={(a) => {
					const seats = plural(a.b.adults + a.b.children, "lugar", "lugares");
					if (a.status === "confirmed")
						return `Para un pago que recibiste por fuera de Mercado Pago, como efectivo o transferencia. Sus ${seats} quedan confirmados y le mandamos la confirmación por email.`;
					return a.b.status === "confirmed" || a.b.paidWithoutSeats
						? `Sus ${seats} quedan libres y le avisamos por email. El reintegro del pago lo hacés aparte, en Mercado Pago.`
						: `Sus ${seats} quedan libres y le avisamos por email.`;
				}}
				confirm={
					asking?.status === "confirmed" ? "Marcar pagada" : "Cancelar reserva"
				}
				keep="Volver"
				onConfirm={answer}
				onClose={() => setAsking(null)}
			/>
		</>
	);
}

const monthFmt = new Intl.DateTimeFormat("es-UY", {
	month: "short",
	year: "numeric",
});
const monthLabel = (m: string) =>
	monthFmt
		.format(new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1, 1))
		.replace(".", "")
		.toLowerCase();

/** People waiting for a seat: write to them when one frees up or a date opens, then take them off. */
function Waitlist({ entries }: { entries: WaitlistEntry[] }) {
	const router = useRouter();
	const [busy, setBusy] = useState<string | null>(null);
	const [asking, setAsking] = useState<WaitlistEntry | null>(null);
	async function remove(w: WaitlistEntry) {
		const key = `${w.tourId}|${w.email}`;
		setBusy(key);
		try {
			await removeFromWaitlist({ data: { tourId: w.tourId, email: w.email } });
			toast(`${w.email} salió de la lista de ${w.tourTitle}.`);
			await router.invalidate();
		} catch (e) {
			toast.error((e as Error).message);
		} finally {
			setBusy(null);
			setAsking(null);
		}
	}
	return (
		<section aria-label="Lista de espera" className="mt-4 flex flex-col gap-4">
			<p className="max-w-prose text-small text-muted-foreground">
				{entries.length
					? "Les llega un email solo cuando se libera un lugar o abrís una fecha, una vez por fecha. Sacalos de la lista cuando reserven o ya no quieran."
					: "Nadie está esperando lugar."}
			</p>
			{entries.length ? (
				<ul className="divide-y rounded-lg border bg-card">
					{entries.map((w) => {
						const key = `${w.tourId}|${w.email}`;
						const message = `Hola, te escribimos de ${AGENCY.name}: hay lugar en ${w.tourTitle}. Reservá en ${AGENCY.domain}/tours/${w.tourId}`;
						return (
							<li
								key={key}
								className="grid gap-x-6 gap-y-3 px-4 py-4 sm:px-5 md:grid-cols-[1fr_auto] md:items-center"
							>
								<div className="flex min-w-0 flex-col gap-1">
									<span className="font-semibold">{w.tourTitle}</span>
									<span className="text-small text-muted-foreground">
										{w.months.length
											? cap(w.months.map(monthLabel).join(", "))
											: "Cualquier fecha"}
										, se anotó el {formatDate(w.createdAt.slice(0, 10))}
									</span>
									{w.notifiedAt ? (
										<span className="text-small text-muted-foreground">
											Avisado por email el{" "}
											{formatDate(w.notifiedAt.slice(0, 10))}
										</span>
									) : null}
									<span className="text-small text-muted-foreground">
										{w.email}
									</span>
								</div>
								<div className="flex flex-wrap items-center gap-2">
									<ContactActions
										name={w.email}
										email={w.email}
										phone={w.whatsapp ?? undefined}
										subject={`Hay lugar: ${w.tourTitle}`}
										message={message}
									/>
									<Button
										size="sm"
										variant="ghost"
										disabled={busy === key}
										onClick={() => setAsking(w)}
									>
										Quitar de la lista
									</Button>
								</div>
							</li>
						);
					})}
				</ul>
			) : null}
			<Confirm
				action={asking}
				busy={!!busy}
				danger
				title={() => "¿Quitar de la lista de espera?"}
				text={(w) =>
					`${w.email} deja de recibir avisos cuando haya lugar en ${w.tourTitle}.`
				}
				confirm="Quitar"
				keep="Volver"
				onConfirm={remove}
				onClose={() => setAsking(null)}
			/>
		</section>
	);
}
