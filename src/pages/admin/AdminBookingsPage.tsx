import { Link, useRouter } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { H1, H2, Lead } from "#/components/page";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import {
	cap,
	formatDate,
	formatMoney,
	plural,
	WhatsAppIcon,
	waHref,
} from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import type { BookingStatus } from "#/lib/bookings";
import {
	type AdminBooking,
	removeFromWaitlist,
	setBookingStatus,
	type WaitlistEntry,
} from "#/server/admin";

const STATUS: Record<
	Exclude<BookingStatus, "held">,
	{ label: string; tone: "outline" | "lagoon" | "destructive" }
> = {
	received: { label: "Esperando pago", tone: "outline" },
	confirmed: { label: "Pagada", tone: "lagoon" },
	cancelled: { label: "Cancelada", tone: "destructive" },
};
// Mercado Pago's payment types, and "manual" for one staff marked as paid.
const PAY: Record<string, string> = {
	credit_card: "Tarjeta de crédito",
	debit_card: "Tarjeta de débito",
	prepaid_card: "Tarjeta prepaga",
	account_money: "Saldo de Mercado Pago",
	ticket: "Abitab / Redpagos",
	manual: "Marcada a mano",
};
const FILTERS = [
	{ value: "received", label: "Esperando pago" },
	{ value: "confirmed", label: "Pagadas" },
	{ value: "cancelled", label: "Canceladas" },
	{ value: "all", label: "Todas" },
] as const;

export default function AdminBookingsPage({
	bookings,
	waitlist,
}: {
	bookings: AdminBooking[];
	waitlist: WaitlistEntry[];
}) {
	const router = useRouter();
	// Waiting for payment, and still within its time to pay.
	const now = new Date().toISOString();
	const live = (b: AdminBooking) =>
		b.status === "received" && (b.holdUntil ?? "") > now;
	const waiting = bookings.filter(live).length;
	// Open on what needs an answer; everything when nothing does.
	const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>(
		waiting ? "received" : "all",
	);
	const [busy, setBusy] = useState<string | null>(null);
	const shown = bookings.filter((b) => filter === "all" || b.status === filter);

	async function answer(b: AdminBooking, status: "confirmed" | "cancelled") {
		if (
			status === "cancelled" &&
			!window.confirm(
				`¿Cancelar la reserva ${b.code}? Sus lugares quedan libres.`,
			)
		)
			return;
		setBusy(b.id);
		try {
			const r = await setBookingStatus({ data: { id: b.id, status } });
			if (r.ok) {
				toast(
					status === "confirmed"
						? `${b.code} marcada como pagada.`
						: `${b.code} cancelada: sus lugares quedaron libres.`,
				);
				await router.invalidate();
			} else
				toast.error("Esa reserva cambió mientras tanto. Recargá la página.");
		} catch (e) {
			toast.error((e as Error).message);
		} finally {
			setBusy(null);
		}
	}

	return (
		<>
			<div className="flex flex-col gap-2">
				<H1 className="text-h1">Reservas</H1>
				<Lead>
					{waiting
						? `${plural(waiting, "reserva está", "reservas están")} esperando que el viajero pague.`
						: "Ninguna está esperando un pago."}
				</Lead>
			</div>
			<ToggleGroup
				variant="segment"
				aria-label="Mostrar"
				className="mt-6 w-auto"
				value={[filter]}
				onValueChange={(v) => v[0] && setFilter(v[0] as typeof filter)}
			>
				{FILTERS.map((f) => (
					<ToggleGroupItem key={f.value} value={f.value} className="px-4">
						{f.label}
						{f.value === "received" && waiting ? (
							<span className="tabular-nums"> ({waiting})</span>
						) : null}
					</ToggleGroupItem>
				))}
			</ToggleGroup>
			{shown.length ? (
				<div className="mt-6 overflow-x-auto rounded-lg border">
					<table className="w-full min-w-[960px] text-left text-small">
						<thead className="border-b bg-muted/50 text-muted-foreground">
							<tr>
								{[
									"Reserva",
									"Tour y fecha",
									"Viajero",
									"Total",
									"Estado",
									"",
								].map((h) => (
									<th key={h} className="px-4 py-3 font-medium">
										{h}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{shown.map((b) => {
								const c = b.contact;
								const message = `Hola${c ? ` ${c.name.split(/\s+/)[0]}` : ""}, te escribimos de ${AGENCY.name} por tu reserva ${b.code} (${b.tourTitle}, ${formatDate(b.date)}).`;
								return (
									<tr key={b.id} className="border-b align-top last:border-b-0">
										<td className="px-4 py-3">
											<span className="font-mono font-semibold">{b.code}</span>
											<span className="block text-muted-foreground">
												{formatDate(b.createdAt.slice(0, 10))}
											</span>
										</td>
										<td className="px-4 py-3">
											<Link
												to="/admin/tours/$id"
												params={{ id: b.tourId }}
												className="rounded-sm font-semibold text-foreground underline decoration-line-strong underline-offset-3"
											>
												{b.tourTitle}
											</Link>
											<span className="block text-muted-foreground">
												{cap(formatDate(b.date))} ·{" "}
												{[
													plural(b.adults, "adulto", "adultos"),
													b.children
														? plural(b.children, "menor", "menores")
														: "",
												]
													.filter(Boolean)
													.join(", ")}
											</span>
										</td>
										<td className="px-4 py-3">
											{c ? (
												<>
													<span className="font-semibold">{c.name}</span>
													<span className="block text-muted-foreground">
														{c.email}
													</span>
													{c.phone ? (
														<span className="block text-muted-foreground">
															{c.phone}
														</span>
													) : null}
												</>
											) : (
												"—"
											)}
										</td>
										<td className="px-4 py-3 tabular-nums">
											<span className="font-semibold">
												{formatMoney(b.total)}
											</span>
											{b.payment ? (
												<span className="block text-muted-foreground">
													{PAY[b.payment.method] ?? b.payment.method}
													{b.payment.installments > 1
														? ` · ${b.payment.installments} cuotas`
														: ""}
												</span>
											) : null}
										</td>
										<td className="px-4 py-3">
											{b.status !== "held" ? (
												<Badge variant={STATUS[b.status].tone}>
													{b.status === "received" && !live(b)
														? "Pago vencido"
														: STATUS[b.status].label}
												</Badge>
											) : null}
										</td>
										<td className="px-4 py-3">
											<div className="flex flex-wrap items-center justify-end gap-1">
												{b.status === "received" ? (
													<Button
														size="sm"
														disabled={busy === b.id}
														onClick={() => answer(b, "confirmed")}
													>
														Marcar pagada
													</Button>
												) : null}
												{b.status !== "cancelled" ? (
													<Button
														size="sm"
														variant="outline"
														disabled={busy === b.id}
														onClick={() => answer(b, "cancelled")}
													>
														Cancelar
													</Button>
												) : null}
												{c?.phone ? (
													<Button
														size="icon-sm"
														variant="ghost"
														nativeButton={false}
														aria-label={`WhatsApp a ${c.name}`}
														render={
															<a
																href={waHref(c.phone, message)}
																target="_blank"
																rel="noopener noreferrer"
															/>
														}
													>
														<WhatsAppIcon />
													</Button>
												) : null}
												{c ? (
													<Button
														size="icon-sm"
														variant="ghost"
														nativeButton={false}
														aria-label={`Email a ${c.name}`}
														render={
															<a
																href={`mailto:${c.email}?subject=${encodeURIComponent(`Tu reserva ${b.code}`)}&body=${encodeURIComponent(message)}`}
															/>
														}
													>
														<Mail />
													</Button>
												) : null}
											</div>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			) : (
				<p className="mt-6 rounded-lg border border-dashed p-8 text-center text-muted-foreground">
					{bookings.length
						? "Ninguna con este estado."
						: "Todavía no hay reservas."}
				</p>
			)}
			<Waitlist entries={waitlist} />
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
		.replace(".", "");

/** People waiting for a seat: write to them when one frees up or a date opens, then take them off. */
function Waitlist({ entries }: { entries: WaitlistEntry[] }) {
	const router = useRouter();
	const [busy, setBusy] = useState<string | null>(null);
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
		}
	}
	return (
		<section aria-labelledby="wait-h" className="mt-12 flex flex-col gap-2">
			<H2 id="wait-h" className="text-h3">
				Lista de espera
			</H2>
			<p className="text-muted-foreground">
				{entries.length
					? "Piden que les avisen cuando se libere un lugar o abras una fecha. Avisales y sacalos de la lista."
					: "Nadie está esperando lugar."}
			</p>
			{entries.length ? (
				<div className="mt-4 overflow-x-auto rounded-lg border">
					<table className="w-full min-w-[760px] text-left text-small">
						<thead className="border-b bg-muted/50 text-muted-foreground">
							<tr>
								{["Tour", "Contacto", "Meses", "Desde", ""].map((h) => (
									<th key={h} className="px-4 py-3 font-medium">
										{h}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{entries.map((w) => {
								const key = `${w.tourId}|${w.email}`;
								const message = `Hola, te escribimos de ${AGENCY.name}: hay lugar en ${w.tourTitle}. Reservá en ${AGENCY.domain}/tours/${w.tourId}`;
								return (
									<tr key={key} className="border-b align-top last:border-b-0">
										<td className="px-4 py-3 font-semibold">{w.tourTitle}</td>
										<td className="px-4 py-3">
											{w.email}
											{w.whatsapp ? (
												<span className="block text-muted-foreground">
													{w.whatsapp}
												</span>
											) : null}
										</td>
										<td className="px-4 py-3">
											{w.months.length
												? w.months.map(monthLabel).join(", ")
												: "Cualquiera"}
										</td>
										<td className="px-4 py-3">
											{formatDate(w.createdAt.slice(0, 10))}
										</td>
										<td className="px-4 py-3">
											<div className="flex flex-wrap items-center justify-end gap-1">
												{w.whatsapp ? (
													<Button
														size="icon-sm"
														variant="ghost"
														nativeButton={false}
														aria-label={`WhatsApp a ${w.email}`}
														render={
															<a
																href={waHref(w.whatsapp, message)}
																target="_blank"
																rel="noopener noreferrer"
															/>
														}
													>
														<WhatsAppIcon />
													</Button>
												) : null}
												<Button
													size="icon-sm"
													variant="ghost"
													nativeButton={false}
													aria-label={`Email a ${w.email}`}
													render={
														<a
															href={`mailto:${w.email}?subject=${encodeURIComponent(`Hay lugar: ${w.tourTitle}`)}&body=${encodeURIComponent(message)}`}
														/>
													}
												>
													<Mail />
												</Button>
												<Button
													size="sm"
													variant="outline"
													disabled={busy === key}
													onClick={() => remove(w)}
												>
													Quitar
												</Button>
											</div>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			) : null}
		</section>
	);
}
