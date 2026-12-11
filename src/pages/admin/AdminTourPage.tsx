import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, Trash2 } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { toast } from "sonner";
import { H1, H3 } from "#/components/page";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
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
import { normalize } from "#/components/wayfare";
import { TONES, TYPES } from "#/lib/catalog";
import type { Errors } from "#/lib/tour-input";
import {
	type AdminTourDetail,
	addWeekly,
	deleteDeparture,
	saveDeparture,
	saveTour,
} from "#/server/admin";
import type { DepartureRow as StoredDeparture } from "#/server/catalog";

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
	{ value: "guaranteed", label: "Salida garantizada" },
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

/** Label, control and its error, wired for screen readers. */
function F(p: {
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
	};
}

export default function AdminTourPage({
	detail,
}: {
	detail: AdminTourDetail | null;
}) {
	const navigate = useNavigate();
	const router = useRouter();
	const creating = !detail;
	const [v, setV] = useState(() => formFrom(detail));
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
		const tour = {
			...v,
			included: v.included.split("\n"),
			excluded: v.excluded.split("\n"),
		};
		const r = await run(() => saveTour({ data: { create: creating, tour } }));
		setSaving(false);
		if (!r) return;
		if (!r.ok) {
			setErrors(r.errors);
			toast.error("Revisá los campos marcados.");
			// Bring the first problem into view.
			requestAnimationFrame(() =>
				document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(),
			);
			return;
		}
		setErrors({});
		toast(
			creating ? "Tour creado. Ahora sumale salidas." : "Cambios guardados.",
		);
		if (creating) navigate({ to: "/admin/tours/$id", params: { id: r.id } });
		else await router.invalidate();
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
			<div className="mt-4 flex flex-wrap items-end justify-between gap-4">
				<H1 className="text-h1">
					{creating ? "Nuevo tour" : detail.tour.title}
				</H1>
				{detail?.published ? (
					<a
						href={`/tours/${detail.tour.id}`}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex items-center gap-1 rounded-sm text-small font-semibold text-foreground underline decoration-line-strong underline-offset-3"
					>
						Ver en el sitio
						<ExternalLink className="size-4" aria-hidden />
					</a>
				) : null}
			</div>

			<form
				method="post"
				onSubmit={save}
				noValidate
				className="mt-8 flex flex-col gap-8"
			>
				<Card className="gap-6 px-6">
					<H3 className="text-h3">Datos</H3>
					<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
						<F label="Nombre" error={errors.title} className="md:col-span-2">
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
						<F
							label="Dirección en el sitio"
							error={errors.slug}
							hint={
								creating
									? `/tours/${v.slug || "…"}. No se puede cambiar después: los links la usan.`
									: "Fija: los links y las salidas la usan."
							}
							className="md:col-span-2"
						>
							{(id, d) => (
								<Input
									id={id}
									aria-describedby={d}
									aria-invalid={!!errors.slug || undefined}
									value={v.slug}
									readOnly={!creating}
									onChange={(e) => {
										setSlugTouched(true);
										set({ slug: e.target.value });
									}}
								/>
							)}
						</F>
						{(
							[
								["place", "Lugar", "Cabo Polonio"],
								["region", "Región", "Rocha"],
							] as const
						).map(([k, label, ph]) => (
							<F key={k} label={label} error={errors[k]}>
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
						<F
							label="Palabras clave"
							error={errors.keywords}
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
						{(
							[
								["days", "Días"],
								["groupSize", "Grupo máximo"],
								["price", "Precio desde ($ por persona)"],
								["childPrice", "Precio menores ($)"],
								["rating", "Puntuación (0 a 5)"],
								["reviews", "Cantidad de opiniones"],
							] as const
						).map(([k, label]) => (
							<F key={k} label={label} error={errors[k]}>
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
					</div>
					<Field data-invalid={!!errors.types}>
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
					<div className="flex flex-col gap-4 border-t pt-6">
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
				</Card>

				<Card className="gap-6 px-6">
					<H3 className="text-h3">Página del tour</H3>
					<F label="Introducción" error={errors.intro}>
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
					<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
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
					</div>
					<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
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
								className={k === "text" ? "md:col-span-2" : undefined}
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
					</div>
					<p className="text-small text-muted-foreground">
						El recorrido, el itinerario y las opiniones todavía se cargan
						aparte.
					</p>
				</Card>

				<div className="flex items-center gap-3">
					<Button
						type="submit"
						size="lg"
						aria-busy={saving || undefined}
						aria-disabled={saving || undefined}
					>
						{creating ? "Crear tour" : "Guardar cambios"}
					</Button>
					<span className="text-small text-muted-foreground">
						{creating ? "Las salidas se agregan después de crearlo." : null}
					</span>
				</div>
			</form>

			{detail ? (
				<Departures
					tourId={detail.tour.id}
					days={detail.tour.days}
					groupSize={detail.tour.groupSize}
					departures={detail.departures}
				/>
			) : null}
		</>
	);
}

type Dep = {
	date: string;
	endDate: string;
	price: string;
	status: string;
	capacity: string;
};
const depForm = (d?: StoredDeparture, groupSize?: number): Dep => ({
	date: d?.date ?? "",
	endDate: d?.end_date ?? "",
	price: d ? String(d.price) : "",
	status: d?.status ?? "available",
	capacity: String(d?.capacity ?? groupSize ?? ""),
});

/** One departure as an editable row (also the "add" row when `departure` is missing). */
function DepartureRow(p: {
	tourId: string;
	days: number;
	groupSize: number;
	departure?: StoredDeparture;
	past?: boolean;
}) {
	const router = useRouter();
	const [v, setV] = useState(() => depForm(p.departure, p.groupSize));
	const [errors, setErrors] = useState<Errors>({});
	const [busy, setBusy] = useState(false);
	const dirty =
		JSON.stringify(v) !== JSON.stringify(depForm(p.departure, p.groupSize));
	async function save() {
		setBusy(true);
		const r = await run(() =>
			saveDeparture({
				data: {
					tourId: p.tourId,
					...(p.departure ? { id: p.departure.id } : {}),
					...v,
					endDate: v.endDate || undefined,
				},
			}),
		);
		setBusy(false);
		if (!r) return;
		if (!r.ok) return setErrors(r.errors);
		setErrors({});
		toast(p.departure ? "Salida guardada." : "Salida agregada.");
		if (!p.departure) setV(depForm(undefined, p.groupSize));
		await router.invalidate();
	}
	async function remove() {
		if (
			!p.departure ||
			!window.confirm("¿Borrar esta salida? No se puede deshacer.")
		)
			return;
		setBusy(true);
		const r = await run(() =>
			deleteDeparture({ data: { tourId: p.tourId, id: p.departure?.id } }),
		);
		setBusy(false);
		if (r?.ok) {
			toast("Salida borrada.");
			await router.invalidate();
		} else if (r?.error) toast.error(r.error);
	}
	const input = (k: keyof Dep, label: string, type = "text") => (
		<Input
			aria-label={label}
			aria-invalid={!!errors[k] || undefined}
			type={type}
			inputMode={type === "text" ? "numeric" : undefined}
			value={v[k]}
			onChange={(e) => setV({ ...v, [k]: e.target.value })}
			className="h-control-sm"
		/>
	);
	const problems = Object.values(errors);
	return (
		<tr className={p.past ? "text-muted-foreground" : undefined}>
			<td className="px-2 py-2">{input("date", "Salida", "date")}</td>
			<td className="px-2 py-2">
				{p.days > 1 ? (
					input("endDate", "Regreso (vacío: se calcula)", "date")
				) : (
					<span className="px-2">—</span>
				)}
			</td>
			<td className="w-28 px-2 py-2">{input("price", "Precio")}</td>
			<td className="px-2 py-2">
				<Select
					items={STATUS_ITEMS}
					value={v.status}
					onValueChange={(x) => x && setV({ ...v, status: x as string })}
				>
					<SelectTrigger
						size="sm"
						aria-label="Estado"
						className="w-full min-w-44"
					>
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
			</td>
			<td className="w-24 px-2 py-2">{input("capacity", "Lugares")}</td>
			<td className="px-2 py-2 tabular-nums">
				{p.departure ? (
					<span
						className={
							p.departure.booked >= p.departure.capacity
								? "font-semibold text-brand-text"
								: undefined
						}
					>
						{p.departure.booked} / {p.departure.capacity}
					</span>
				) : (
					<span className="text-muted-foreground">—</span>
				)}
			</td>
			<td className="px-2 py-2">
				<div className="flex items-center gap-1">
					<Button
						size="sm"
						variant={p.departure ? "outline" : "default"}
						disabled={busy || (p.departure && !dirty)}
						onClick={save}
					>
						{p.departure ? "Guardar" : "Agregar"}
					</Button>
					{p.departure ? (
						<Button
							size="icon-sm"
							variant="ghost"
							disabled={busy}
							onClick={remove}
							aria-label="Borrar salida"
						>
							<Trash2 />
						</Button>
					) : null}
				</div>
				{problems.length ? (
					<p role="alert" className="mt-1 max-w-56 text-small text-destructive">
						{problems.join(" ")}
					</p>
				) : null}
			</td>
		</tr>
	);
}

function Departures(p: {
	tourId: string;
	days: number;
	groupSize: number;
	departures: StoredDeparture[];
}) {
	const today = new Date().toISOString().slice(0, 10);
	return (
		<section aria-labelledby="deps-h" className="mt-12 flex flex-col gap-6">
			<div className="flex flex-col gap-2">
				<H3 id="deps-h" className="text-h2">
					Salidas
				</H3>
				<p className="text-muted-foreground">
					Fechas, precio por persona y lugares a la venta. «Últimos lugares» y
					«Agotada» se muestran solos según lo reservado; acá solo marcás si
					está garantizada o la cerrás. Sin regreso, se calcula con los días del
					tour.
				</p>
			</div>
			<div className="overflow-x-auto rounded-lg border">
				<table className="w-full min-w-[900px] text-left text-small">
					<thead className="border-b bg-muted/50 text-muted-foreground">
						<tr>
							{[
								"Salida",
								"Regreso",
								"Precio",
								"Estado",
								"Lugares",
								"Reservados",
								"",
							].map((h) => (
								<th key={h} className="px-4 py-3 font-medium">
									{h}
								</th>
							))}
						</tr>
					</thead>
					<tbody className="[&>tr]:border-b">
						{p.departures.map((d) => (
							<DepartureRow
								key={d.id}
								tourId={p.tourId}
								days={p.days}
								groupSize={p.groupSize}
								departure={d}
								past={d.date < today}
							/>
						))}
						<DepartureRow
							key={`new-${p.departures.length}`}
							tourId={p.tourId}
							days={p.days}
							groupSize={p.groupSize}
						/>
					</tbody>
				</table>
			</div>
			<Weekly tourId={p.tourId} groupSize={p.groupSize} />
		</section>
	);
}

/** The same departure every week for a season. */
function Weekly(p: { tourId: string; groupSize: number }) {
	const router = useRouter();
	const [v, setV] = useState({
		date: "",
		until: "",
		price: "",
		status: "available",
		capacity: String(p.groupSize),
	});
	const [errors, setErrors] = useState<Errors>({});
	const [busy, setBusy] = useState(false);
	async function add(e: React.FormEvent) {
		e.preventDefault();
		setBusy(true);
		const r = await run(() => addWeekly({ data: { tourId: p.tourId, ...v } }));
		setBusy(false);
		if (!r) return;
		if (!r.ok) return setErrors(r.errors);
		setErrors({});
		toast(`${r.count} salidas agregadas.`);
		setV({ ...v, date: "", until: "" });
		await router.invalidate();
	}
	return (
		<Card className="gap-4 px-6">
			<div>
				<H3 className="text-h3">Repetir cada semana</H3>
				<p className="text-small text-muted-foreground">
					Para armar una temporada de una vez: una salida por semana, el mismo
					día, hasta la fecha que elijas (60 como máximo).
				</p>
			</div>
			<form
				method="post"
				onSubmit={add}
				noValidate
				className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_7rem_6rem_minmax(11rem,1fr)_auto]"
			>
				<F label="Primera salida" error={errors.date}>
					{(id) => (
						<Input
							id={id}
							type="date"
							value={v.date}
							onChange={(e) => setV({ ...v, date: e.target.value })}
						/>
					)}
				</F>
				<F label="Hasta" error={errors.until}>
					{(id) => (
						<Input
							id={id}
							type="date"
							value={v.until}
							onChange={(e) => setV({ ...v, until: e.target.value })}
						/>
					)}
				</F>
				<F label="Precio" error={errors.price}>
					{(id) => (
						<Input
							id={id}
							inputMode="numeric"
							value={v.price}
							onChange={(e) => setV({ ...v, price: e.target.value })}
						/>
					)}
				</F>
				<F label="Lugares" error={errors.capacity}>
					{(id) => (
						<Input
							id={id}
							inputMode="numeric"
							value={v.capacity}
							onChange={(e) => setV({ ...v, capacity: e.target.value })}
						/>
					)}
				</F>
				<F label="Estado" error={errors.status}>
					{(id) => (
						<Select
							items={STATUS_ITEMS}
							value={v.status}
							onValueChange={(x) => x && setV({ ...v, status: x as string })}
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
				<Button
					type="submit"
					className="lg:mt-[calc(var(--text-small--line-height)*1em+0.5rem)]"
					disabled={busy}
				>
					Agregar salidas
				</Button>
			</form>
		</Card>
	);
}
