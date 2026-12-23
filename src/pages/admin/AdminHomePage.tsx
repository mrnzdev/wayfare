import { Link } from "@tanstack/react-router";
import { ChevronRight, Copy, Mail, PencilLine } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import {
	cap,
	formatDate,
	formatRange,
	isoToDate,
	plural,
} from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import { type Passenger, weekName, weekStart } from "#/lib/manifest";
import type { AdminDeparture } from "#/server/admin";
import type { View } from "./AdminBookingsPage";
import {
	ContactActions,
	deadline,
	Legend,
	PageHeader,
	people,
	SeatStrip,
} from "./parts";

const dayFmt = new Intl.DateTimeFormat("es-UY", { weekday: "short" });
const clean = (s: string) => s.replace(".", "").toLowerCase();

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
	repeated,
	onOpen,
}: {
	d: AdminDeparture;
	/** Same day as the row above: the date is there already. */
	repeated: boolean;
	onOpen: () => void;
}) {
	const date = isoToDate(d.date);
	return (
		<li className={repeated ? undefined : "border-t first:border-t-0"}>
			<button
				type="button"
				onClick={onOpen}
				className="grid min-h-14 w-full grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:gap-x-4"
			>
				<span className="sr-only">{formatDate(d.date)}</span>
				{repeated ? null : (
					<span aria-hidden className="flex flex-col items-center leading-none">
						<span className="font-display text-h3 tabular-nums">
							{date.getDate()}
						</span>
						<span className="text-small text-muted-foreground">
							{clean(dayFmt.format(date))}
						</span>
					</span>
				)}
				<span className="col-start-2 grid min-w-0 items-center gap-x-6 gap-y-1.5 md:grid-cols-[minmax(0,1fr)_12.25rem]">
					<span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
						<span className="line-clamp-2 font-semibold">{d.tourTitle}</span>
						{d.status === "guaranteed" ? <Badge>Garantizada</Badge> : null}
						{d.published ? null : <Badge variant="outline">Borrador</Badge>}
					</span>
					<SeatStrip seats={d.seats} />
				</span>
				<span className="col-start-3 flex items-center justify-end gap-2 sm:min-w-28">
					<Availability d={d} />
					<ChevronRight
						className="size-4 shrink-0 text-muted-foreground max-sm:hidden"
						aria-hidden
					/>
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
				) : p.paidWithoutSeats ? (
					<Badge variant="destructive">Pago sin lugar</Badge>
				) : p.expired ? (
					<Badge variant="destructive">Pago vencido</Badge>
				) : (
					<Badge variant="outline">
						Paga hasta {deadline(p.holdUntil ?? "")}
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
			<div className="mt-1">
				<ContactActions
					name={c.name}
					email={c.email}
					phone={c.phone}
					subject={`Tu reserva ${p.code}`}
					message={message}
				/>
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
			<div className="flex-1 overflow-y-auto px-6">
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
	// Paid with no seat left: money taken, so it comes first and isn't a lapsed payment.
	const seatless = all.filter((p) => p.paidWithoutSeats).length;
	const lapsed = all.filter((p) => p.expired && !p.paidWithoutSeats).length;
	const items = [
		seatless && {
			text: `${plural(seatless, "viajero pagó", "viajeros pagaron")} sin lugar`,
			hint: "Ofreceles otra fecha o devolveles el pago.",
			ver: "lapsed",
			urgent: true,
		},
		toPay && {
			text: `${plural(toPay, "reserva espera", "reservas esperan")} el pago`,
			hint: "Si no pagan a tiempo, sus lugares se liberan solos.",
			ver: "waiting",
		},
		lapsed && {
			text: `${plural(lapsed, "pago venció", "pagos vencieron")} sin completarse`,
			hint: "Escribiles: quizás quieren pagar de otra forma.",
			ver: "lapsed",
			urgent: true,
		},
		waiting && {
			text: `${plural(waiting, "persona espera", "personas esperan")} un lugar`,
			hint: "Les llega un email solo cuando hay lugar.",
			ver: "waitlist",
		},
	].filter(Boolean) as {
		text: string;
		hint: string;
		ver: View;
		urgent?: boolean;
	}[];
	return (
		<section aria-labelledby="todo-h" className="rounded-lg border bg-card">
			<h2 id="todo-h" className="px-4 pt-4 pb-2 font-semibold">
				Para atender
			</h2>
			{items.length ? (
				<ul className="divide-y overflow-hidden rounded-b-lg">
					{items.map((it) => (
						<li key={it.text}>
							<Link
								to="/admin/reservas"
								search={{ ver: it.ver }}
								className="flex items-start gap-3 px-4 py-3 text-foreground no-underline transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
							>
								<span
									className={`mt-2 size-2 shrink-0 rounded-full ${it.urgent ? "bg-brand" : "shadow-[inset_0_0_0_1.5px_var(--line-strong)]"}`}
									aria-hidden
								/>
								<span className="flex min-w-0 flex-1 flex-col">
									<span className="font-semibold">{it.text}</span>
									<span className="text-small text-muted-foreground max-md:hidden">
										{it.hint}
									</span>
								</span>
								<ChevronRight
									className="mt-1 size-4 shrink-0 text-muted-foreground"
									aria-hidden
								/>
							</Link>
						</li>
					))}
				</ul>
			) : (
				<p className="px-4 pb-4 text-small text-muted-foreground">
					Todo al día: no hay pagos ni personas esperando.
				</p>
			)}
		</section>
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
	const [onlyBooked, setOnlyBooked] = useState(false);
	const booked = departures.filter((d) => d.passengers.length);
	const weeks = new Map<string, AdminDeparture[]>();
	for (const d of onlyBooked ? booked : departures) {
		const w = weekStart(d.date);
		weeks.set(w, [...(weeks.get(w) ?? []), d]);
	}
	return (
		<>
			<PageHeader
				title="Salidas"
				lead="Quién viaja en cada fecha y cuántos lugares quedan."
			/>
			<div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem] xl:gap-8">
				<aside className="xl:sticky xl:top-10 xl:col-start-2 xl:row-start-1">
					<ToDo departures={departures} waiting={waiting} />
				</aside>
				{departures.length ? (
					<div className="flex min-w-0 flex-col gap-6 xl:col-start-1 xl:row-start-1">
						<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
							<ToggleGroup
								variant="segment"
								spacing={0.5}
								aria-label="Mostrar"
								value={[onlyBooked ? "booked" : "all"]}
								onValueChange={(v) => v[0] && setOnlyBooked(v[0] === "booked")}
							>
								<ToggleGroupItem value="all" className="px-4">
									Todas
								</ToggleGroupItem>
								<ToggleGroupItem value="booked" className="px-4">
									Con reservas
									<span className="tabular-nums opacity-70">
										{booked.length}
									</span>
								</ToggleGroupItem>
							</ToggleGroup>
							<Legend />
						</div>
						{weeks.size ? null : (
							<p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
								Ninguna salida tiene reservas todavía.
							</p>
						)}
						{[...weeks].map(([w, list]) => {
							const travellers = list.reduce(
								(n, d) => n + d.seats.paid + d.seats.pending,
								0,
							);
							return (
								<section
									key={w}
									aria-labelledby={`w-${w}`}
									className="flex flex-col gap-2"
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
									<ul className="overflow-hidden rounded-lg border bg-card">
										{list.map((d, i) => (
											<DepartureItem
												key={d.id}
												d={d}
												repeated={list[i - 1]?.date === d.date}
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
					</div>
				) : (
					<div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-8">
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
			</div>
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
