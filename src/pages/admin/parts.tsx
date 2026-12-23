// Pieces the panel's pages share: how a group and a payment deadline read, how to reach a
// traveller, and the confirmation before something that can't be undone.
import { ArrowDown, ArrowUp, Mail, Search, Trash2 } from "lucide-react";
import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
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
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "#/components/ui/field";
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

/** A group of fields: what it's about on the left, the fields on the right (stacked below desktop). */
export function Group(p: {
	title: string;
	hint?: string;
	children: ReactNode;
}) {
	const id = useId();
	return (
		<section
			aria-labelledby={id}
			className="grid gap-x-10 gap-y-5 border-t py-8 first:border-t-0 first:pt-0 lg:grid-cols-[14rem_minmax(0,1fr)]"
		>
			<div className="flex flex-col gap-1">
				<h2 id={id} className="font-semibold">
					{p.title}
				</h2>
				{p.hint ? (
					<p className="max-w-prose text-small text-muted-foreground">
						{p.hint}
					</p>
				) : null}
			</div>
			<div className="grid min-w-0 grid-cols-2 items-start gap-x-4 gap-y-5">
				{p.children}
			</div>
		</section>
	);
}

/** Label, control and its error, wired for screen readers. */
export function F(p: {
	label: string;
	error?: string;
	hint?: ReactNode;
	className?: string;
	children: (id: string, describedBy?: string) => ReactNode;
}) {
	const id = useId();
	const describedBy = [p.error && `${id}-e`, p.hint && `${id}-h`]
		.filter(Boolean)
		.join(" ");
	return (
		<Field data-invalid={!!p.error} className={p.className}>
			<FieldLabel htmlFor={id}>{p.label}</FieldLabel>
			{p.children(id, describedBy || undefined)}
			{p.error ? <FieldError id={`${id}-e`}>{p.error}</FieldError> : null}
			{p.hint ? (
				<FieldDescription id={`${id}-h`}>{p.hint}</FieldDescription>
			) : null}
		</Field>
	);
}

export const move = <T,>(list: T[], from: number, to: number) => {
	const out = [...list];
	out.splice(to, 0, ...out.splice(from, 1));
	return out;
};

/** One item of a list that can be reordered: its number, its fields, and up / down / remove. */
export function Item(p: {
	/** "Parada 2", "Día 1": names the item and its buttons. */
	label: string;
	marker?: ReactNode;
	index: number;
	count: number;
	onMove: (to: number) => void;
	/** Missing: it can't be removed. */
	onRemove?: () => void;
	onFocus?: () => void;
	children: ReactNode;
}) {
	return (
		<li
			className="flex flex-col gap-4 rounded-lg border bg-card p-4"
			onFocus={p.onFocus}
		>
			<div className="flex items-center gap-2">
				{p.marker}
				<h3 className="mr-auto font-semibold">{p.label}</h3>
				<Button
					type="button"
					size="icon-sm"
					variant="ghost"
					aria-label={`Subir ${p.label}`}
					disabled={p.index === 0}
					onClick={() => p.onMove(p.index - 1)}
				>
					<ArrowUp />
				</Button>
				<Button
					type="button"
					size="icon-sm"
					variant="ghost"
					aria-label={`Bajar ${p.label}`}
					disabled={p.index === p.count - 1}
					onClick={() => p.onMove(p.index + 1)}
				>
					<ArrowDown />
				</Button>
				<Button
					type="button"
					size="icon-sm"
					variant="ghost"
					aria-label={`Quitar ${p.label}`}
					disabled={!p.onRemove}
					onClick={p.onRemove}
				>
					<Trash2 />
				</Button>
			</div>
			<div className="grid grid-cols-2 items-start gap-x-4 gap-y-4">
				{p.children}
			</div>
		</li>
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
