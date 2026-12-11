import { Link } from "@tanstack/react-router";
import { ChevronRight, Copy, Mail, PencilLine } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { H1 } from "#/components/page";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import {
	cap,
	formatDate,
	formatRange,
	isoToDate,
	plural,
	WhatsAppIcon,
	waHref,
} from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import {
	type Passenger,
	type Seats,
	weekName,
	weekStart,
} from "#/lib/manifest";
import type { AdminDeparture } from "#/server/admin";

const people = (adults: number, children: number) =>
	[
		plural(adults, "adulto", "adultos"),
		children ? plural(children, "menor", "menores") : "",
	]
		.filter(Boolean)
		.join(", ");
const timeFmt = new Intl.DateTimeFormat("es-UY", {
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
	timeZone: AGENCY.timeZone,
});
const dayFmt = new Intl.DateTimeFormat("es-UY", { weekday: "short" });
const monthFmt = new Intl.DateTimeFormat("es-UY", { month: "short" });
// Standalone month names come capitalized ("Dic"); the panel writes them lowercase.
const clean = (s: string) => s.replace(".", "").toLowerCase();

/** One mark per seat: paid, waiting for payment, free. Small groups make this literal. */
function SeatStrip({ seats, className }: { seats: Seats; className?: string }) {
	const marks = [
		...Array<"paid">(Math.min(seats.paid, seats.capacity)).fill("paid"),
		...Array<"pending">(
			Math.max(0, Math.min(seats.pending, seats.capacity - seats.paid)),
		).fill("pending"),
		...Array<"free">(seats.free).fill("free"),
	];
	return (
		<span
			role="img"
			aria-label={`${seats.paid} pagados, ${seats.pending} esperando pago, ${seats.free} libres, de ${seats.capacity}`}
			className={`flex flex-wrap gap-1 ${className ?? ""}`}
		>
			{marks.map((m, i) => (
				<span
					// biome-ignore lint/suspicious/noArrayIndexKey: seats have no identity of their own
					key={i}
					data-seat={m}
					className="size-2.5 rounded-full data-[seat=free]:shadow-[inset_0_0_0_1.5px_var(--line-strong)] data-[seat=paid]:bg-lagoon data-[seat=pending]:bg-brand/30 data-[seat=pending]:shadow-[inset_0_0_0_1.5px_var(--brand)]"
				/>
			))}
		</span>
	);
}

function Legend() {
	return (
		<p className="flex flex-wrap gap-x-5 gap-y-1 text-small text-muted-foreground">
			{(
				[
					["paid", "Pagado"],
					["pending", "Esperando pago"],
					["free", "Libre"],
				] as const
			).map(([m, label]) => (
				<span key={m} className="inline-flex items-center gap-2">
					<span
						data-seat={m}
						aria-hidden
						className="size-2.5 rounded-full data-[seat=free]:shadow-[inset_0_0_0_1.5px_var(--line-strong)] data-[seat=paid]:bg-lagoon data-[seat=pending]:bg-brand/30 data-[seat=pending]:shadow-[inset_0_0_0_1.5px_var(--brand)]"
					/>
					{label}
				</span>
			))}
		</p>
	);
}

/** What the departure needs to say on the right: closed, full, or how many seats are left. */
function Availability({ d }: { d: AdminDeparture }) {
	if (d.status === "soldout") return <Badge variant="outline">Cerrada</Badge>;
	if (!d.seats.free) return <Badge variant="lagoon">Completa</Badge>;
	return (
		<span className="text-small whitespace-nowrap tabular-nums">
			{plural(d.seats.free, "lugar libre", "libres")}
		</span>
	);
}

function DepartureItem({
	d,
	onOpen,
}: {
	d: AdminDeparture;
	onOpen: () => void;
}) {
	const date = isoToDate(d.date);
	return (
		<li>
			<button
				type="button"
				onClick={onOpen}
				className="grid w-full grid-cols-[3.25rem_1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-4 text-left transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5"
			>
				<span className="flex flex-col items-center leading-none">
					<span className="text-small text-muted-foreground">
						{clean(dayFmt.format(date))}
					</span>
					<span className="font-display text-h2 tabular-nums">
						{date.getDate()}
					</span>
					<span className="text-small text-muted-foreground">
						{clean(monthFmt.format(date))}
					</span>
				</span>
				<span className="flex min-w-0 flex-col gap-2">
					<span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
						<span className="line-clamp-2 font-semibold">{d.tourTitle}</span>
						{d.status === "guaranteed" ? (
							<Badge variant="default">Garantizada</Badge>
						) : null}
						{d.published ? null : <Badge variant="outline">Borrador</Badge>}
					</span>
					<SeatStrip seats={d.seats} />
				</span>
				<span className="flex items-center gap-2">
					<Availability d={d} />
					<ChevronRight className="size-4 text-muted-foreground" aria-hidden />
				</span>
			</button>
		</li>
	);
}

function PassengerItem({ p, d }: { p: Passenger; d: AdminDeparture }) {
	const c = p.contact;
	if (!c) return null;
	const names = c.companions.map((t) => t.name.trim()).filter(Boolean);
	const message = `Hola ${c.name.split(/\s+/)[0]}, te escribimos de ${AGENCY.name} por tu reserva ${p.code} (${d.tourTitle}, ${formatDate(d.date)}).`;
	return (
		<li
			className={`flex flex-col gap-1 py-4 ${p.expired ? "text-muted-foreground" : ""}`}
		>
			<div className="flex items-start justify-between gap-3">
				<span className="font-semibold">{c.name}</span>
				{p.status === "confirmed" ? (
					<Badge variant="lagoon">Pagada</Badge>
				) : p.expired ? (
					<Badge variant="destructive">Pago vencido</Badge>
				) : (
					<Badge variant="outline">
						Paga hasta {timeFmt.format(new Date(p.holdUntil ?? ""))}
					</Badge>
				)}
			</div>
			<span className="text-small text-muted-foreground">
				{people(p.adults, p.children)}, reserva {p.code}
			</span>
			{names.length ? (
				<span className="text-small text-muted-foreground">
					Con {names.join(", ")}
				</span>
			) : null}
			<div className="mt-1 flex items-center gap-1">
				{c.phone ? (
					<Button
						size="sm"
						variant="outline"
						nativeButton={false}
						render={
							<a
								href={waHref(c.phone, message)}
								target="_blank"
								rel="noopener noreferrer"
							/>
						}
					>
						<WhatsAppIcon data-icon="inline-start" />
						{c.phone}
					</Button>
				) : null}
				<Button
					size="icon-sm"
					variant="ghost"
					nativeButton={false}
					aria-label={`Email a ${c.name}`}
					render={
						<a
							href={`mailto:${c.email}?subject=${encodeURIComponent(`Tu reserva ${p.code}`)}&body=${encodeURIComponent(message)}`}
						/>
					}
				>
					<Mail />
				</Button>
			</div>
		</li>
	);
}

/** The departure's passenger list: who's coming, how to reach them, all at once or one by one. */
function Manifest({ d }: { d: AdminDeparture }) {
	const going = d.passengers.filter((p) => !p.expired && p.contact);
	const phones = going.filter((p) => p.contact?.phone);
	const emails = going.map((p) => p.contact?.email).join(",");
	async function copyPhones() {
		const list = phones
			.map((p) => `${p.contact?.name}: ${p.contact?.phone}`)
			.join("\n");
		try {
			await navigator.clipboard.writeText(list);
			toast("Teléfonos copiados.");
		} catch {
			toast.error("No se pudo copiar. Copialos de la lista.");
		}
	}
	const s = d.seats;
	const travellers = going.reduce((n, p) => n + p.seats, 0);
	return (
		<>
			<SheetHeader className="gap-3 border-b">
				<SheetTitle className="pr-10 font-display text-h3">
					{d.tourTitle}
				</SheetTitle>
				<SheetDescription>
					{cap(formatRange(d.date, d.endDate ?? undefined))}.{" "}
					{plural(travellers, "viajero", "viajeros")} de {s.capacity} lugares
					{s.free ? `, ${plural(s.free, "libre", "libres")}` : ""}.
				</SheetDescription>
				<SeatStrip seats={s} />
				<Link
					to="/admin/tours/$id"
					params={{ id: d.tourId }}
					className="inline-flex w-fit items-center gap-1 rounded-sm text-small font-semibold text-foreground underline decoration-line-strong underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
				>
					<PencilLine className="size-4" aria-hidden />
					Editar las salidas de este tour
				</Link>
			</SheetHeader>
			<div className="flex-1 overflow-y-auto px-4">
				{d.passengers.length ? (
					<ul className="divide-y">
						{d.passengers.map((p) => (
							<PassengerItem key={p.id} p={p} d={d} />
						))}
					</ul>
				) : (
					<p className="py-8 text-center text-muted-foreground">
						Nadie reservó esta salida todavía.
					</p>
				)}
				{s.inCheckout ? (
					<p className="pb-6 text-small text-muted-foreground">
						{s.inCheckout === 1
							? "1 lugar está apartado por alguien que está completando su reserva."
							: `${s.inCheckout} lugares están apartados por alguien que está completando su reserva.`}
					</p>
				) : null}
			</div>
			{going.length ? (
				<SheetFooter className="flex-row flex-wrap border-t">
					<Button
						variant="outline"
						size="sm"
						nativeButton={false}
						render={
							<a
								href={`mailto:?bcc=${emails}&subject=${encodeURIComponent(`${d.tourTitle}, ${formatDate(d.date)}`)}`}
							/>
						}
					>
						<Mail data-icon="inline-start" />
						Escribir a todos
					</Button>
					{phones.length ? (
						<Button variant="outline" size="sm" onClick={copyPhones}>
							<Copy data-icon="inline-start" />
							Copiar teléfonos
						</Button>
					) : null}
				</SheetFooter>
			) : null}
		</>
	);
}

/** What's waiting on staff: payments to follow up and people asking for a seat. */
function ToDo({
	departures,
	waiting,
}: {
	departures: AdminDeparture[];
	waiting: number;
}) {
	const all = departures.flatMap((d) => d.passengers);
	const toPay = all.filter((p) => p.status === "received" && !p.expired).length;
	const lapsed = all.filter((p) => p.expired).length;
	const items = [
		toPay && {
			text: `${plural(toPay, "reserva espera", "reservas esperan")} el pago`,
			hint: "Se cancelan solas si no pagan a tiempo.",
		},
		lapsed && {
			text: `${plural(lapsed, "pago venció", "pagos vencieron")} sin completarse`,
			hint: "Escribiles: quizás quieren pagar de otra forma.",
		},
		waiting && {
			text: `${plural(waiting, "persona espera", "personas esperan")} un lugar`,
			hint: "Avisales cuando abras fechas.",
			hash: "wait-h",
		},
	].filter(Boolean) as { text: string; hint: string; hash?: string }[];
	if (!items.length) return null;
	return (
		<ul className="mt-6 flex flex-col divide-y rounded-lg border">
			{items.map((it) => (
				<li key={it.text}>
					<Link
						to="/admin/reservas"
						hash={it.hash}
						className="flex items-center gap-4 px-4 py-3 text-foreground no-underline transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5"
					>
						<span
							className="size-2 shrink-0 rounded-full bg-brand"
							aria-hidden
						/>
						<span className="flex min-w-0 flex-1 flex-col">
							<span className="font-semibold">{it.text}</span>
							<span className="text-small text-muted-foreground">
								{it.hint}
							</span>
						</span>
						<ChevronRight
							className="size-4 text-muted-foreground"
							aria-hidden
						/>
					</Link>
				</li>
			))}
		</ul>
	);
}

export default function AdminHomePage({
	departures,
	waiting,
}: {
	departures: AdminDeparture[];
	waiting: number;
}) {
	const [openId, setOpenId] = useState<string | null>(null);
	// Keep the last one rendered while the sheet closes.
	const [shown, setShown] = useState<AdminDeparture | null>(null);
	const open = departures.find((d) => d.id === openId) ?? shown;
	const today = new Date().toISOString().slice(0, 10);
	const weeks = new Map<string, AdminDeparture[]>();
	for (const d of departures) {
		const w = weekStart(d.date);
		weeks.set(w, [...(weeks.get(w) ?? []), d]);
	}
	return (
		<>
			<H1 className="text-h1">Salidas</H1>
			<ToDo departures={departures} waiting={waiting} />
			{departures.length ? (
				<>
					<div className="mt-10">
						<Legend />
					</div>
					{[...weeks].map(([w, list]) => {
						const travellers = list.reduce(
							(n, d) => n + d.seats.paid + d.seats.pending,
							0,
						);
						return (
							<section
								key={w}
								aria-labelledby={`w-${w}`}
								className="mt-6 flex flex-col gap-3"
							>
								<div className="flex items-baseline justify-between gap-4">
									<h2 id={`w-${w}`} className="font-semibold">
										{weekName(w, today) ?? `Semana del ${formatDate(w)}`}
									</h2>
									<span className="text-small text-muted-foreground tabular-nums">
										{travellers
											? plural(travellers, "viajero", "viajeros")
											: "Sin reservas"}
									</span>
								</div>
								<ul className="divide-y overflow-hidden rounded-lg border">
									{list.map((d) => (
										<DepartureItem
											key={d.id}
											d={d}
											onOpen={() => {
												setOpenId(d.id);
												setShown(d);
											}}
										/>
									))}
								</ul>
							</section>
						);
					})}
				</>
			) : (
				<div className="mt-8 flex flex-col items-start gap-3 rounded-lg border border-dashed p-8">
					<p className="font-semibold">No hay salidas por delante.</p>
					<p className="text-muted-foreground">
						Abrí fechas desde cada tour para que se puedan reservar.
					</p>
					<Button
						variant="outline"
						nativeButton={false}
						render={<Link to="/admin/tours" />}
					>
						Ir a los tours
					</Button>
				</div>
			)}
			<Sheet
				open={!!openId}
				onOpenChange={(o) => {
					if (!o) setOpenId(null);
				}}
			>
				<SheetContent className="w-[min(100vw,28rem)]">
					{open ? <Manifest d={open} /> : null}
				</SheetContent>
			</Sheet>
		</>
	);
}
