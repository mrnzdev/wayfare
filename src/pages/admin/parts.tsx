// Pieces the panel's pages share: how a group and a payment deadline read, how to reach a
// traveller, and the confirmation before something that can't be undone.
import { Mail, Search } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { H1 } from "#/components/page";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { plural, WhatsAppIcon, waHref } from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import type { Seats } from "#/lib/manifest";

/** A panel page's title, a line under it, and its main action on the right. */
export function PageHeader(p: {
	title: ReactNode;
	lead?: ReactNode;
	actions?: ReactNode;
}) {
	return (
		<div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
			<div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
				<H1 className="text-h2 text-balance">{p.title}</H1>
				{p.lead ? <p className="text-muted-foreground">{p.lead}</p> : null}
			</div>
			{p.actions}
		</div>
	);
}

export function SearchBox(p: {
	label: string;
	placeholder: string;
	value: string;
	onChange: (v: string) => void;
	className?: string;
}) {
	return (
		<div className={`relative max-w-md ${p.className ?? ""}`}>
			<Search
				className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
				aria-hidden
			/>
			<Input
				type="search"
				aria-label={p.label}
				placeholder={p.placeholder}
				value={p.value}
				onChange={(e) => p.onChange(e.target.value)}
				className="pl-10"
			/>
		</div>
	);
}

/** "2 adultos, 1 menor". */
export const people = (adults: number, children: number) =>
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
/** "11:44", in the agency's time zone (the same on the server and in the browser). */
export const clock = (iso: string) => timeFmt.format(new Date(iso));

/** WhatsApp (showing the number, so it can be read out too) and email, with a message started. */
export function ContactActions(p: {
	name: string;
	email: string;
	phone?: string;
	subject: string;
	message: string;
}) {
	return (
		<div className="flex flex-wrap items-center gap-1">
			{p.phone ? (
				<Button
					size="sm"
					variant="outline"
					nativeButton={false}
					aria-label={`WhatsApp a ${p.name}, ${p.phone}`}
					render={
						<a
							href={waHref(p.phone, p.message)}
							target="_blank"
							rel="noopener noreferrer"
						/>
					}
				>
					<WhatsAppIcon data-icon="inline-start" />
					{p.phone}
				</Button>
			) : null}
			<Button
				size="icon-sm"
				variant="ghost"
				nativeButton={false}
				aria-label={`Email a ${p.name}`}
				render={
					<a
						href={`mailto:${p.email}?subject=${encodeURIComponent(p.subject)}&body=${encodeURIComponent(p.message)}`}
					/>
				}
			>
				<Mail />
			</Button>
		</div>
	);
}

/** Asks before an action that can't be undone. Closed while `action` is null. */
export function Confirm<T>(p: {
	action: T | null;
	title: (a: T) => string;
	text: (a: T) => string;
	confirm: string;
	keep: string;
	/** The action destroys something (red button). */
	danger?: boolean;
	busy: boolean;
	onConfirm: (a: T) => void;
	onClose: () => void;
}) {
	const a = p.action;
	// Opened from a button, not a Dialog.Trigger: hand focus back to that button on close.
	const opener = useRef<HTMLElement | null>(null);
	const open = a !== null;
	useLayoutEffect(() => {
		if (open) opener.current = document.activeElement as HTMLElement | null;
	}, [open]);
	return (
		<Dialog open={a !== null} onOpenChange={(o) => !o && p.onClose()}>
			<DialogContent
				showCloseButton={false}
				finalFocus={opener}
				className="sm:max-w-md"
			>
				{a !== null ? (
					<>
						<DialogHeader>
							<DialogTitle>{p.title(a)}</DialogTitle>
							<DialogDescription>{p.text(a)}</DialogDescription>
						</DialogHeader>
						<DialogFooter>
							<Button variant="outline" onClick={p.onClose}>
								{p.keep}
							</Button>
							<Button
								variant={p.danger ? "destructive" : "default"}
								aria-busy={p.busy || undefined}
								disabled={p.busy}
								onClick={() => p.onConfirm(a)}
							>
								{p.confirm}
							</Button>
						</DialogFooter>
					</>
				) : null}
			</DialogContent>
		</Dialog>
	);
}

const dayOf = new Intl.DateTimeFormat("en-CA", { timeZone: AGENCY.timeZone });
const dayFmt = new Intl.DateTimeFormat("es-UY", {
	weekday: "short",
	day: "numeric",
	month: "short",
	timeZone: AGENCY.timeZone,
});
/** Until when a booking can be paid: "11:44" today, or the day for a coupon ("vie 15 ene"). */
export function deadline(iso: string, now = new Date().toISOString()) {
	const d = new Date(iso);
	return dayOf.format(d) === dayOf.format(new Date(now))
		? clock(iso)
		: dayFmt.format(d).replace(/[.,]/g, "");
}

/** One mark per seat: paid, waiting for payment, free. Small groups make this literal. */
export function SeatStrip({
	seats,
	className,
}: {
	seats: Seats;
	className?: string;
}) {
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

export function Legend() {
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
