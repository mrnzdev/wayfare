import {
	Link,
	useBlocker,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, Plus, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Field,
	FieldDescription,
	FieldError,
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
import { Switch } from "#/components/ui/switch";
import { Textarea } from "#/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import {
	cap,
	formatDate,
	formatMoney,
	formatRange,
	normalize,
	plural,
} from "#/components/wayfare";
import { TONES, TYPES } from "#/lib/catalog";
import type { Errors } from "#/lib/tour-input";
import {
	type AdminTourDetail,
	addWeekly,
	deleteDeparture,
	saveDeparture,
	saveTour,
} from "#/server/admin";
import { Confirm, F, Group, Legend, PageHeader, SeatStrip } from "./parts";
import { quotesFrom, quotesInput, ReviewsEditor } from "./ReviewsEditor";
import { RouteEditor, routeFrom, routeInput } from "./RouteEditor";

/** What the page is split into. Departures come first: they change every week, the rest rarely. */
export const TABS = [
	{ value: "salidas", label: "Salidas" },
	{ value: "datos", label: "Datos" },
	{ value: "recorrido", label: "Recorrido" },
	{ value: "pagina", label: "Página" },
] as const;
export type Tab = (typeof TABS)[number]["value"];
/** The tab a field (or its error) is on; a save that fails opens the one with the problem. */
const tabOf = (field: string): Tab =>
	/^(route|stops|itinerary)/.test(field)
		? "recorrido"
		: /^(intro|included|excluded|meeting|rating|reviews|quotes)/.test(field)
			? "pagina"
			: "datos";

const TONE_LABELS = {
	brand: "Marca",
	lagoon: "Laguna",
	citron: "Lima",
	sky: "Cielo",
	ink: "Tinta",
};
const PACE_ITEMS = [
	{ value: "Tranquilo", label: "Tranquilo" },
	{ value: "Activo", label: "Activo" },
];
// What staff set. "Últimos lugares" and "Agotada" also show on their own when seats run low or out.
const STATUS_ITEMS = [
	{ value: "available", label: "Abierta" },
	{ value: "guaranteed", label: "Garantizada" },
	{ value: "soldout", label: "Cerrada" },
];

/** "Colonia y Carmelo" → "colonia-y-carmelo" (the tour's address on the site). */
const slugify = (s: string) =>
	normalize(s)
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 60);

// Server errors become toasts; field errors stay on the form.
async function run<T>(op: () => Promise<T>): Promise<T | null> {
	try {
		return await op();
	} catch (e) {
		toast.error((e as Error).message || "No se pudo guardar.");
		return null;
	}
}

function SwitchRow(p: {
	label: string;
	hint: string;
	checked: boolean;
	onChange: (v: boolean) => void;
}) {
	const id = useId();
	return (
		<Field orientation="horizontal" className="justify-between gap-6">
			<div>
				<FieldLabel htmlFor={id} className="font-semibold">
					{p.label}
				</FieldLabel>
				<FieldDescription>{p.hint}</FieldDescription>
			</div>
			<Switch id={id} checked={p.checked} onCheckedChange={p.onChange} />
		</Field>
	);
}

function formFrom(detail: AdminTourDetail | null) {
	const t = detail?.tour;
	const c = detail?.content;
	return {
		slug: t?.id ?? "",
		published: detail?.published ?? false,
		isNew: t ? !!t.isNew : true,
		title: t?.title ?? "",
		place: t?.place ?? "",
		region: t?.region ?? "",
		keywords: t?.keywords ?? "",
		coords: t?.coords ?? "",
		days: String(t?.days ?? 1),
		groupSize: String(t?.groupSize ?? 12),
		pace: t?.pace ?? "Tranquilo",
		price: String(t?.price ?? ""),
		childPrice: String(c?.childPrice ?? ""),
		rating: t?.rating ?? "5.0",
		reviews: String(t?.reviews ?? 0),
		tone: t?.tone ?? "brand",
		types: (t?.types ?? []) as string[],
		intro: c?.intro ?? "",
		included: (c?.included ?? []).join("\n"),
		excluded: (c?.excluded ?? []).join("\n"),
		meeting: c?.meeting ?? { title: "", text: "", map: "" },
		route: routeFrom(c),
		quotes: quotesFrom(c),
	};
}

export default function AdminTourPage({
	detail,
	tab,
}: {
	detail: AdminTourDetail | null;
	tab: Tab;
}) {
	const navigate = useNavigate();
	const router = useRouter();
	const creating = !detail;
	const [v, setV] = useState(() => formFrom(detail));
	// What's stored, to tell whether there's anything to save (and to discard back to).
	const [saved, setSaved] = useState(v);
	const dirty = JSON.stringify(v) !== JSON.stringify(saved);
	// The tabs with unsaved edits.
	const changed = new Set(
		(Object.keys(v) as (keyof typeof v)[])
			.filter((k) => JSON.stringify(v[k]) !== JSON.stringify(saved[k]))
			.map(tabOf),
	);
	const leaving = useRef(false);
	const blocker = useBlocker({
		// Changing tabs stays on this page and keeps the edits: only leaving asks.
		shouldBlockFn: ({ current, next }) =>
			dirty && !leaving.current && current.pathname !== next.pathname,
		enableBeforeUnload: () => dirty && !leaving.current,
		withResolver: true,
	});
	const [slugTouched, setSlugTouched] = useState(!creating);
	const [errors, setErrors] = useState<Errors>({});
	const [saving, setSaving] = useState(false);
	const set = (patch: Partial<typeof v>) => setV((x) => ({ ...x, ...patch }));
	const text = (k: keyof typeof v) => ({
		value: v[k] as string,
		onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
			set({ [k]: e.target.value }),
	});

	async function save(e: React.FormEvent) {
		e.preventDefault();
		setSaving(true);
		const { route, ...fields } = v;
		const tour = {
			...fields,
			...routeInput(route),
			quotes: quotesInput(v.quotes),
			included: v.included.split("\n"),
			excluded: v.excluded.split("\n"),
		};
		const r = await run(() => saveTour({ data: { create: creating, tour } }));
		setSaving(false);
		if (!r) return;
		if (!r.ok) {
			setErrors(r.errors);
			toast.error("Revisá los campos marcados.");
			// Open the tab that has the problem, unless this one has some too.
			const tabs = Object.keys(r.errors).map(tabOf);
			if (!creating && !tabs.includes(tab))
				await navigate({
					to: "/admin/tours/$id",
					params: { id: detail.tour.id },
					search: { ver: tabs[0] },
					replace: true,
				});
			// Bring the first problem into view.
			requestAnimationFrame(() =>
				document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(),
			);
			return;
		}
		setErrors({});
		setSaved(v);
		toast(
			creating
				? "Tour creado. Ahora sumale salidas y el recorrido."
				: "Cambios guardados.",
		);
		if (creating) {
			leaving.current = true;
			navigate({ to: "/admin/tours/$id", params: { id: r.id } });
		} else await router.invalidate();
	}

	return (
		<>
			<Link
				to="/admin/tours"
				className="inline-flex items-center gap-1 rounded-sm text-small text-muted-foreground no-underline hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
			>
				<ArrowLeft className="size-4" aria-hidden />
				Tours
			</Link>
			<div className="mt-3">
				<PageHeader
					title={creating ? "Nuevo tour" : detail.tour.title}
					lead={
						creating
							? "Completá los datos. Las salidas y el recorrido se agregan después de crearlo."
							: detail.published
								? "Publicado en el sitio."
								: "Borrador: solo se ve acá."
					}
					actions={
						detail?.published ? (
							<Button
								variant="outline"
								size="sm"
								nativeButton={false}
								render={
									<a
										href={`/tours/${detail.tour.id}`}
										target="_blank"
										rel="noopener noreferrer"
									/>
								}
							>
								Ver en el sitio
								<ExternalLink data-icon="inline-end" />
							</Button>
						) : null
					}
				/>
			</div>
			{detail ? (
				<nav
					aria-label="Secciones del tour"
					className="mt-5 flex gap-5 border-b sm:gap-6"
				>
					{TABS.map((t) => (
						<Link
							key={t.value}
							to="/admin/tours/$id"
							params={{ id: detail.tour.id }}
							search={t.value === "salidas" ? {} : { ver: t.value }}
							replace
							resetScroll={false}
							aria-current={tab === t.value ? "page" : undefined}
							data-on={tab === t.value || undefined}
							className="-mb-px inline-flex h-control-md items-center gap-2 border-b-2 border-transparent font-medium text-muted-foreground no-underline transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-on:border-foreground data-on:font-semibold data-on:text-foreground"
						>
							{t.label}
							{changed.has(t.value) ? (
								<span className="size-2 rounded-full bg-brand">
									<span className="sr-only">con cambios sin guardar</span>
								</span>
							) : null}
						</Link>
					))}
				</nav>
			) : null}

			<form
				method="post"
				onSubmit={save}
				noValidate
				hidden={tab === "salidas"}
				className="mt-8"
			>
				{/* They all stay mounted: what's typed in one is still there after looking at another. */}
				<div hidden={!creating && tab !== "datos"}>
					<Group title="Lo básico" hint="Cómo se llama y quién lo encuentra.">
						<F label="Nombre" error={errors.title} className="col-span-2">
							{(id, d) => (
								<Input
									id={id}
									aria-describedby={d}
									aria-invalid={!!errors.title || undefined}
									value={v.title}
									onChange={(e) =>
										set({
											title: e.target.value,
											...(slugTouched ? {} : { slug: slugify(e.target.value) }),
										})
									}
								/>
							)}
						</F>
						{creating ? (
							<F
								label="Dirección en el sitio"
								error={errors.slug}
								hint={`/tours/${v.slug || "…"}. No se puede cambiar después: los links la usan.`}
								className="col-span-2"
							>
								{(id, d) => (
									<Input
										id={id}
										aria-describedby={d}
										aria-invalid={!!errors.slug || undefined}
										value={v.slug}
										onChange={(e) => {
											setSlugTouched(true);
											set({ slug: e.target.value });
										}}
									/>
								)}
							</F>
						) : (
							<p className="col-span-2 text-small text-muted-foreground">
								Dirección en el sitio:{" "}
								<span className="font-mono text-foreground">
									/tours/{v.slug}
								</span>
							</p>
						)}
						<Field data-invalid={!!errors.types} className="col-span-2">
							<FieldLabel>Tipo de experiencia</FieldLabel>
							<ToggleGroup
								variant="chip"
								multiple
								aria-label="Tipo de experiencia"
								className="flex-wrap"
								value={v.types}
								onValueChange={(x) => set({ types: x as string[] })}
							>
								{TYPES.map((o) => (
									<ToggleGroupItem key={o.value} value={o.value}>
										{o.label}
									</ToggleGroupItem>
								))}
							</ToggleGroup>
							{errors.types ? <FieldError>{errors.types}</FieldError> : null}
						</Field>
						<F
							label="Palabras clave"
							error={errors.keywords}
							className="col-span-2"
							hint="Otros nombres por los que la buscan (Carmelo, bodegas…)."
						>
							{(id, d) => (
								<Input
									id={id}
									aria-describedby={d}
									aria-invalid={!!errors.keywords || undefined}
									{...text("keywords")}
								/>
							)}
						</F>
					</Group>
					<Group
						title="Dónde"
						hint="Ubica el tour en la búsqueda y en el mapa."
					>
						{(
							[
								["place", "Lugar", "Cabo Polonio"],
								["region", "Región", "Rocha"],
							] as const
						).map(([k, label, ph]) => (
							<F
								key={k}
								label={label}
								error={errors[k]}
								className="max-sm:col-span-2"
							>
								{(id, d) => (
									<Input
										id={id}
										aria-describedby={d}
										aria-invalid={!!errors[k] || undefined}
										placeholder={ph}
										{...text(k)}
									/>
								)}
							</F>
						))}
						<F
							label="Coordenadas"
							error={errors.coords}
							className="max-sm:col-span-2"
							hint="Para el mapa, como 34.47° S 57.84° W."
						>
							{(id, d) => (
								<Input
									id={id}
									aria-describedby={d}
									aria-invalid={!!errors.coords || undefined}
									{...text("coords")}
								/>
							)}
						</F>
					</Group>
					<Group
						title="Precio y grupo"
						hint="Cada salida nueva arranca con este precio y estos lugares; después se pueden cambiar en la salida."
					>
						{(
							[
								["days", "Días"],
								["groupSize", "Grupo máximo"],
								["price", "Precio desde ($ por persona)"],
								["childPrice", "Precio menores ($)"],
							] as const
						).map(([k, label]) => (
							<F key={k} label={label} error={errors[k]}>
								{(id, d) => (
									<Input
										id={id}
										aria-describedby={d}
										aria-invalid={!!errors[k] || undefined}
										inputMode="numeric"
										{...text(k)}
									/>
								)}
							</F>
						))}
						<F label="Ritmo" error={errors.pace}>
							{(id) => (
								<Select
									items={PACE_ITEMS}
									value={v.pace}
									onValueChange={(x) => x && set({ pace: x as string })}
								>
									<SelectTrigger id={id} className="w-full">
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										{PACE_ITEMS.map((o) => (
											<SelectItem key={o.value} value={o.value}>
												{o.label}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							)}
						</F>
					</Group>
					<Group title="En el sitio" hint="Si se ve, y cómo se ve su tarjeta.">
						<div className="col-span-2 flex flex-col gap-5">
							{(
								[
									[
										"published",
										"Publicado",
										"Se ve en el sitio, con sus salidas desde hoy.",
									],
									[
										"isNew",
										"Nueva ruta",
										"Muestra la etiqueta «Nueva ruta» en la tarjeta.",
									],
								] as const
							).map(([k, label, hint]) => (
								<SwitchRow
									key={k}
									label={label}
									hint={hint}
									checked={v[k]}
									onChange={(x) => set({ [k]: x })}
								/>
							))}
						</div>
						<F label="Color de fondo de la foto" error={errors.tone}>
							{(id) => (
								<Select
									items={TONES.map((t) => ({
										value: t,
										label: TONE_LABELS[t],
									}))}
									value={v.tone}
									onValueChange={(x) => x && set({ tone: x as typeof v.tone })}
								>
									<SelectTrigger id={id} className="w-full">
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										{TONES.map((t) => (
											<SelectItem key={t} value={t}>
												{TONE_LABELS[t]}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							)}
						</F>
					</Group>
				</div>
				{/* The map needs its real size to draw, so it waits for its tab; the edits live in `v`. */}
				{!creating && tab === "recorrido" ? (
					<RouteEditor
						value={v.route}
						onChange={(route, restructured) => {
							set({ route });
							if (restructured) setErrors({});
						}}
						errors={errors}
						tripDays={Number(v.days) || detail.tour.days}
					/>
				) : null}
				<div
					hidden={!creating && tab !== "pagina"}
					className={creating ? "border-t pt-8" : undefined}
				>
					<Group
						title="Presentación"
						hint="Lo primero que se lee en la página del tour."
					>
						<F label="Introducción" error={errors.intro} className="col-span-2">
							{(id, d) => (
								<Textarea
									id={id}
									rows={4}
									aria-describedby={d}
									aria-invalid={!!errors.intro || undefined}
									{...text("intro")}
								/>
							)}
						</F>
					</Group>
					<Group title="Qué incluye" hint="Aclara dudas antes de reservar.">
						{(
							[
								["included", "Qué incluye"],
								["excluded", "Qué no incluye"],
							] as const
						).map(([k, label]) => (
							<F
								key={k}
								label={label}
								error={errors[k]}
								hint="Una cosa por línea."
								className="max-md:col-span-2"
							>
								{(id, d) => (
									<Textarea
										id={id}
										rows={5}
										aria-describedby={d}
										aria-invalid={!!errors[k] || undefined}
										{...text(k)}
									/>
								)}
							</F>
						))}
					</Group>
					<Group
						title="Encuentro"
						hint="También va en el email de confirmación."
					>
						{(
							[
								[
									"title",
									"Punto de encuentro",
									"Terminal Tres Cruces, puerta 2 · 7:30 h",
								],
								[
									"map",
									"Búsqueda en el mapa",
									"Terminal Tres Cruces, Montevideo",
								],
								["text", "Detalle del encuentro", "Llegá 15 minutos antes."],
							] as const
						).map(([k, label, ph]) => (
							<F
								key={k}
								label={label}
								error={errors[`meeting.${k}`]}
								className={k === "text" ? "col-span-2" : "max-md:col-span-2"}
							>
								{(id, d) => (
									<Input
										id={id}
										aria-describedby={d}
										aria-invalid={!!errors[`meeting.${k}`] || undefined}
										placeholder={ph}
										value={v.meeting[k]}
										onChange={(e) =>
											set({ meeting: { ...v.meeting, [k]: e.target.value } })
										}
									/>
								)}
							</F>
						))}
					</Group>
					<Group
						title="Opiniones"
						hint="La puntuación y el total van en la tarjeta del tour. Abajo, las que se destacan en su página."
					>
						{(
							[
								["rating", "Puntuación (0 a 5)"],
								["reviews", "Cantidad total de opiniones"],
							] as const
						).map(([k, label]) => (
							<F
								key={k}
								label={label}
								error={errors[k]}
								className="max-sm:col-span-2"
							>
								{(id, d) => (
									<Input
										id={id}
										aria-describedby={d}
										aria-invalid={!!errors[k] || undefined}
										inputMode={k === "rating" ? "decimal" : "numeric"}
										{...text(k)}
									/>
								)}
							</F>
						))}
						<ReviewsEditor
							value={v.quotes}
							onChange={(quotes, restructured) => {
								set({ quotes });
								if (restructured) setErrors({});
							}}
							errors={errors}
						/>
					</Group>
				</div>

				{/* Only when there's something to save, and in view wherever they are in the form. */}
				{creating || dirty ? (
					<div className="motion-enter sticky bottom-[calc(var(--admin-nav)+1rem)] z-10 mt-6 flex flex-wrap items-center justify-end gap-2 rounded-lg border bg-card p-2 pl-5 shadow-lift [--enter-duration:150ms] [--enter-y:0.5rem]">
						<span className="mr-auto flex items-center gap-2 text-small text-muted-foreground">
							{creating ? null : (
								<span className="size-2 rounded-full bg-brand" aria-hidden />
							)}
							{creating
								? "Se crea como borrador, salvo que actives «Publicado»."
								: "Cambios sin guardar"}
						</span>
						{creating ? null : (
							<Button
								type="button"
								size="sm"
								variant="ghost"
								onClick={() => {
									setV(saved);
									setErrors({});
								}}
							>
								Descartar
							</Button>
						)}
						<Button
							type="submit"
							size="sm"
							aria-busy={saving || undefined}
							disabled={saving}
						>
							{creating ? "Crear tour" : "Guardar"}
						</Button>
					</div>
				) : null}
			</form>

			<Confirm
				action={blocker.status === "blocked" ? blocker : null}
				busy={false}
				danger
				title={() => "¿Salir sin guardar?"}
				text={() => "Los cambios que hiciste en este tour se pierden."}
				confirm="Salir sin guardar"
				keep="Seguir editando"
				onConfirm={(b) => b.proceed?.()}
				onClose={() => blocker.reset?.()}
			/>
			{detail && tab === "salidas" ? (
				<Departures
					tourId={detail.tour.id}
					days={detail.tour.days}
					price={detail.tour.price}
					groupSize={detail.tour.groupSize}
					departures={detail.departures}
				/>
			) : null}
		</>
	);
}

type StoredDep = AdminTourDetail["departures"][number];
type Dep = {
	date: string;
	endDate: string;
	price: string;
	status: string;
	capacity: string;
};
const depForm = (d: StoredDep): Dep => ({
	date: d.date,
	endDate: d.end_date ?? "",
	price: String(d.price),
	status: d.status,
	capacity: String(d.capacity),
});

/** The fields a departure has, for editing one or adding new ones. */
function DepartureFields(p: {
	v: Dep & { until?: string };
	set: (patch: Partial<Dep & { until: string }>) => void;
	errors: Errors;
	days: number;
	weekly?: boolean;
}) {
	const { v, set, errors } = p;
	return (
		<div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-3 lg:grid-cols-5">
			<F label={p.weekly ? "Primera salida" : "Salida"} error={errors.date}>
				{(id, d) => (
					<Input
						id={id}
						type="date"
						aria-describedby={d}
						aria-invalid={!!errors.date || undefined}
						value={v.date}
						onChange={(e) => set({ date: e.target.value })}
					/>
				)}
			</F>
			{p.weekly ? (
				<F label="Hasta" error={errors.until}>
					{(id, d) => (
						<Input
							id={id}
							type="date"
							aria-describedby={d}
							aria-invalid={!!errors.until || undefined}
							value={v.until ?? ""}
							onChange={(e) => set({ until: e.target.value })}
						/>
					)}
				</F>
			) : p.days > 1 ? (
				<F
					label="Regreso"
					error={errors.endDate}
					hint="Vacío: se calcula con los días del tour."
				>
					{(id, d) => (
						<Input
							id={id}
							type="date"
							aria-describedby={d}
							aria-invalid={!!errors.endDate || undefined}
							value={v.endDate}
							onChange={(e) => set({ endDate: e.target.value })}
						/>
					)}
				</F>
			) : null}
			<F label="Precio ($)" error={errors.price}>
				{(id, d) => (
					<Input
						id={id}
						inputMode="numeric"
						aria-describedby={d}
						aria-invalid={!!errors.price || undefined}
						value={v.price}
						onChange={(e) => set({ price: e.target.value })}
					/>
				)}
			</F>
			<F label="Lugares" error={errors.capacity}>
				{(id, d) => (
					<Input
						id={id}
						inputMode="numeric"
						aria-describedby={d}
						aria-invalid={!!errors.capacity || undefined}
						value={v.capacity}
						onChange={(e) => set({ capacity: e.target.value })}
					/>
				)}
			</F>
			<F label="Estado" error={errors.status}>
				{(id) => (
					<Select
						items={STATUS_ITEMS}
						value={v.status}
						onValueChange={(x) => x && set({ status: x as string })}
					>
						<SelectTrigger id={id} className="w-full">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{STATUS_ITEMS.map((o) => (
								<SelectItem key={o.value} value={o.value}>
									{o.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
			</F>
		</div>
	);
}

/** One departure: how full it is at a glance; "Editar" opens its fields right there. */
function DepartureItem(p: {
	tourId: string;
	days: number;
	d: StoredDep;
	past?: boolean;
}) {
	const router = useRouter();
	const [editing, setEditing] = useState(false);
	const [v, setV] = useState(() => depForm(p.d));
	const [errors, setErrors] = useState<Errors>({});
	const [busy, setBusy] = useState(false);
	const [asking, setAsking] = useState<StoredDep | null>(null);
	const editRef = useRef<HTMLButtonElement>(null);
	const taken = p.d.seats.paid + p.d.seats.pending;
	const close = () => {
		setEditing(false);
		setErrors({});
		setV(depForm(p.d));
		requestAnimationFrame(() => editRef.current?.focus());
	};
	async function save(e: React.FormEvent) {
		e.preventDefault();
		setBusy(true);
		const r = await run(() =>
			saveDeparture({
				data: {
					tourId: p.tourId,
					id: p.d.id,
					...v,
					endDate: v.endDate || undefined,
				},
			}),
		);
		setBusy(false);
		if (!r) return;
		if (!r.ok) return setErrors(r.errors);
		toast("Salida guardada.");
		setEditing(false);
		setErrors({});
		await router.invalidate();
	}
	async function remove(d: StoredDep) {
		setBusy(true);
		const r = await run(() =>
			deleteDeparture({ data: { tourId: p.tourId, id: d.id } }),
		);
		setBusy(false);
		setAsking(null);
		if (r?.ok) {
			toast("Salida borrada.");
			await router.invalidate();
		} else if (r?.error) toast.error(r.error);
	}
	return (
		<li className={p.past ? "text-muted-foreground" : undefined}>
			<div className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(9rem,1fr)_2fr_auto_auto] sm:px-5">
				<span className="flex flex-col gap-1">
					<span className="font-semibold">
						{cap(formatRange(p.d.date, p.d.end_date ?? undefined))}
					</span>
					{p.d.status === "guaranteed" ? (
						<Badge>Garantizada</Badge>
					) : p.d.status === "soldout" ? (
						<Badge variant="outline">Cerrada</Badge>
					) : null}
				</span>
				<span className="col-span-2 row-start-2 flex flex-col gap-1.5 sm:col-span-1 sm:row-start-auto">
					<SeatStrip seats={p.d.seats} />
					<span className="text-small text-muted-foreground tabular-nums">
						{taken
							? `${taken} de ${p.d.capacity} reservados`
							: `${p.d.capacity} lugares, ninguno reservado`}
					</span>
				</span>
				<span className="tabular-nums max-sm:hidden">
					{formatMoney(p.d.price)}
				</span>
				<Button
					ref={editRef}
					size="sm"
					variant="outline"
					aria-expanded={editing}
					onClick={() => (editing ? close() : setEditing(true))}
				>
					{editing ? "Cerrar" : "Editar"}
				</Button>
			</div>
			{editing ? (
				<form
					method="post"
					onSubmit={save}
					noValidate
					className="flex flex-col gap-4 border-t bg-muted/30 px-4 py-5 sm:px-5"
				>
					<DepartureFields
						v={v}
						set={(x) => setV({ ...v, ...x })}
						errors={errors}
						days={p.days}
					/>
					<div className="flex flex-wrap items-center gap-2">
						<Button type="submit" size="sm" disabled={busy}>
							Guardar salida
						</Button>
						<Button type="button" size="sm" variant="ghost" onClick={close}>
							Cancelar
						</Button>
						{taken ? (
							<span className="ml-auto text-small text-muted-foreground">
								Tiene reservas: para no vender más lugares, cerrala.
							</span>
						) : (
							<Button
								type="button"
								size="sm"
								variant="ghost"
								className="ml-auto text-destructive"
								disabled={busy}
								onClick={() => setAsking(p.d)}
							>
								<Trash2 data-icon="inline-start" />
								Borrar salida
							</Button>
						)}
					</div>
				</form>
			) : null}
			<Confirm
				action={asking}
				busy={busy}
				danger
				title={(d) => `¿Borrar la salida del ${formatDate(d.date)}?`}
				text={() => "Deja de verse en el sitio. No se puede deshacer."}
				confirm="Borrar salida"
				keep="Volver"
				onConfirm={remove}
				onClose={() => setAsking(null)}
			/>
		</li>
	);
}

/** Add one departure, or the same one every week for a season. */
function AddDepartures(p: {
	tourId: string;
	days: number;
	price: number;
	groupSize: number;
	/** Closes the form; missing when there's nothing else to show. */
	onClose?: () => void;
}) {
	const router = useRouter();
	const blank = {
		date: "",
		endDate: "",
		until: "",
		price: String(p.price || ""),
		status: "available",
		capacity: String(p.groupSize),
	};
	const [v, setV] = useState(blank);
	const [weekly, setWeekly] = useState(false);
	const [errors, setErrors] = useState<Errors>({});
	const [busy, setBusy] = useState(false);
	const weeklyId = useId();
	async function add(e: React.FormEvent) {
		e.preventDefault();
		setBusy(true);
		const { until, endDate, ...base } = v;
		const r = await run<
			{ ok: true; count?: number } | { ok: false; errors: Errors }
		>(() =>
			weekly
				? addWeekly({ data: { tourId: p.tourId, ...base, until } })
				: saveDeparture({
						data: { tourId: p.tourId, ...base, endDate: endDate || undefined },
					}),
		);
		setBusy(false);
		if (!r) return;
		if (!r.ok) return setErrors(r.errors);
		setErrors({});
		toast(
			weekly
				? `${plural(r.count ?? 0, "salida agregada", "salidas agregadas")}.`
				: "Salida agregada.",
		);
		setV({ ...v, date: "", endDate: "", until: "" });
		await router.invalidate();
	}
	return (
		<form
			method="post"
			onSubmit={add}
			noValidate
			className="flex flex-col gap-5 rounded-lg border bg-card p-4 sm:p-5"
		>
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div>
					<h2 className="font-semibold">Agregar salidas</h2>
					<p className="text-small text-muted-foreground">
						{weekly
							? "Una salida por semana, el mismo día, hasta la fecha que elijas (60 como máximo)."
							: "Una fecha. Para armar una temporada, repetila cada semana."}
					</p>
				</div>
				<Field orientation="horizontal" className="w-auto gap-3">
					<Switch
						id={weeklyId}
						checked={weekly}
						onCheckedChange={(x) => {
							setWeekly(x);
							setErrors({});
						}}
					/>
					<FieldLabel htmlFor={weeklyId}>Repetir cada semana</FieldLabel>
				</Field>
			</div>
			<DepartureFields
				v={v}
				set={(x) => setV({ ...v, ...x })}
				errors={errors}
				days={p.days}
				weekly={weekly}
			/>
			<div className="flex flex-wrap gap-2">
				<Button type="submit" size="sm" disabled={busy}>
					{weekly ? "Agregar salidas" : "Agregar salida"}
				</Button>
				{p.onClose ? (
					<Button type="button" size="sm" variant="ghost" onClick={p.onClose}>
						Cerrar
					</Button>
				) : null}
			</div>
		</form>
	);
}

function Departures(p: {
	tourId: string;
	days: number;
	price: number;
	groupSize: number;
	departures: StoredDep[];
}) {
	const today = new Date().toISOString().slice(0, 10);
	const upcoming = p.departures.filter((d) => d.date >= today);
	const past = p.departures.filter((d) => d.date < today).reverse();
	const [adding, setAdding] = useState(false);
	const addRef = useRef<HTMLButtonElement>(null);
	const form = (
		<AddDepartures
			tourId={p.tourId}
			days={p.days}
			price={p.price}
			groupSize={p.groupSize}
			onClose={
				upcoming.length
					? () => {
							setAdding(false);
							requestAnimationFrame(() => addRef.current?.focus());
						}
					: undefined
			}
		/>
	);
	return (
		<section aria-label="Salidas" className="mt-6 flex flex-col gap-4">
			{upcoming.length ? (
				<>
					<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
						<Legend />
						{adding ? null : (
							<Button ref={addRef} size="sm" onClick={() => setAdding(true)}>
								<Plus data-icon="inline-start" />
								Agregar salidas
							</Button>
						)}
					</div>
					{adding ? form : null}
					<ul className="divide-y overflow-hidden rounded-lg border bg-card">
						{upcoming.map((d) => (
							<DepartureItem
								key={`${d.id}-${d.date}-${d.price}-${d.capacity}-${d.status}-${d.end_date}`}
								tourId={p.tourId}
								days={p.days}
								d={d}
							/>
						))}
					</ul>
					<p className="max-w-prose text-small text-muted-foreground">
						«Últimos lugares» y «Agotada» se muestran solos según lo reservado;
						acá marcás si está garantizada o la cerrás.
					</p>
				</>
			) : (
				<>
					<p className="rounded-lg border border-dashed p-6 text-muted-foreground">
						No tiene fechas por delante: no se puede reservar. Agregá la
						primera.
					</p>
					{form}
				</>
			)}
			{past.length ? (
				<details className="group motion-collapse rounded-lg border">
					<summary className="cursor-pointer list-none rounded-lg px-5 py-4 font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
						Salidas pasadas ({past.length})
					</summary>
					<ul className="divide-y border-t">
						{past.map((d) => (
							<DepartureItem
								key={d.id}
								tourId={p.tourId}
								days={p.days}
								d={d}
								past
							/>
						))}
					</ul>
				</details>
			) : null}
		</section>
	);
}
