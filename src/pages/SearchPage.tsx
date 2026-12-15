import { useNavigate } from "@tanstack/react-router";
import { List, Map as MapIcon, Search, SlidersHorizontal } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { H1, useStickySide } from "#/components/page";
import { Page, TourCardFor, useCatalog } from "#/components/site";
import { Button } from "#/components/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldLabel,
} from "#/components/ui/field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Slider } from "#/components/ui/slider";
import { Switch } from "#/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import {
	type ActiveFilter,
	ActiveFilters,
	FilterGroup,
	FilterSheet,
	formatMoney,
	formatRange,
	plural,
	SearchBar,
	TourMap,
	WhatsAppButton,
} from "#/components/wayfare";
import { AGENCY } from "#/data/agency";
import { priceRange, regionsOf, suggestions, TYPES } from "#/lib/catalog";
import {
	type Duration,
	durOk,
	type Filters,
	facetCount,
	results,
	type SalidasSearch,
	type Sort,
	toFilters,
	toSearch,
	whenInfo,
} from "#/lib/search";
import { cn } from "#/lib/utils";

// Enough that a regional catalog shows whole; "Mostrar más" only once it really grows.
const PAGE = 24;
/** The search with nothing chosen: what the catalog has to show at all. */
const BASE = toFilters({});
const DURATIONS: { value: Duration; label: string }[] = [
	{ value: "", label: "Todas" },
	{ value: "1", label: "1 día" },
	{ value: "2-3", label: "2–3 días" },
	{ value: "4+", label: "4+ días" },
];
const monthFmt = new Intl.DateTimeFormat("es-UY", {
	month: "long",
	year: "numeric",
});
function monthLabel(m: string) {
	const [y, mo] = m.split("-").map(Number);
	const s = monthFmt.format(new Date(y, mo - 1, 1));
	return s.charAt(0).toUpperCase() + s.slice(1);
}
const SORTS: { value: Sort; label: string }[] = [
	{ value: "relevance", label: "Recomendadas" },
	{ value: "date", label: "Próxima salida" },
	{ value: "price-asc", label: "Menor precio" },
	{ value: "price-desc", label: "Mayor precio" },
	{ value: "rating", label: "Mejor puntuadas" },
];

// Filter rows: a switch with hint, and a checkbox with its facet count.
function SwitchRow(p: {
	label: string;
	hint: string;
	checked: boolean;
	disabled?: boolean;
	onChange: (v: boolean) => void;
}) {
	const id = useId();
	return (
		<Field
			orientation="horizontal"
			data-disabled={p.disabled || undefined}
			className="py-1.5 data-disabled:opacity-45"
		>
			<FieldContent>
				<FieldLabel htmlFor={id} className="text-body">
					{p.label}
				</FieldLabel>
				<FieldDescription>{p.hint}</FieldDescription>
			</FieldContent>
			<Switch
				id={id}
				checked={p.checked}
				disabled={p.disabled}
				onCheckedChange={p.onChange}
			/>
		</Field>
	);
}
// Option chips with their result counts: one control for every "pick options" filter.
// An option with no results is disabled, unless it is selected (so it can always be removed).
function ChipFacet(p: {
	label: string;
	options: { value: string; label: string; count: number }[];
	value: string[];
	onChange: (v: string[]) => void;
	multiple?: boolean;
}) {
	return (
		<ToggleGroup
			variant="chip"
			size="sm"
			multiple={p.multiple}
			aria-label={p.label}
			className="flex-wrap"
			value={p.value}
			onValueChange={(v) => p.onChange(v as string[])}
		>
			{p.options.map((o) => {
				const on = p.value.includes(o.value);
				return (
					<ToggleGroupItem
						key={o.value}
						value={o.value}
						disabled={!o.count && !on}
						className="group/chip"
					>
						{o.label}
						<span className="text-xs text-muted-foreground tabular-nums group-data-pressed/chip:text-background/70">
							{o.count}
						</span>
					</ToggleGroupItem>
				);
			})}
		</ToggleGroup>
	);
}

const people = (n: number) => `${n} ${n === 1 ? "persona" : "personas"}`;

export default function SearchPage({ search }: { search: SalidasSearch }) {
	const navigate = useNavigate({ from: "/salidas" });
	const [sideRef, sideTop] = useStickySide();
	const f = toFilters(search);
	const { tours } = useCatalog();
	// The price slider spans this agency's catalog; at its top it means "any price".
	const prices = priceRange(tours);
	const anyPrice = Number.POSITIVE_INFINITY;
	const [shown, setShown] = useState(PAGE);
	const [sheetOpen, setSheetOpen] = useState(false);
	const [barKey, setBarKey] = useState(0);
	const [sel, setSel] = useState<string | null>(null);
	const [hov, setHov] = useState<string | null>(null);
	const countRef = useRef<HTMLHeadingElement>(null);
	const gridRef = useRef<HTMLDivElement>(null);
	const firstNew = useRef(-1);

	// The URL is the state: filters are shareable, bookmarkable and survive Back.
	function set(patch: Partial<Filters>, opts?: { remount?: boolean }) {
		// Remount the search bar once the URL has changed, so it starts from the new values.
		navigate({
			search: toSearch({ ...f, ...patch }),
			replace: true,
			resetScroll: false,
		}).then(() => opts?.remount && setBarKey((k) => k + 1));
		setShown(PAGE);
	}
	const focusCount = () => setTimeout(() => countRef.current?.focus(), 0);
	useEffect(() => {
		if (firstNew.current >= 0 && gridRef.current) {
			(
				gridRef.current.children[firstNew.current] as HTMLElement | undefined
			)?.focus();
			firstNew.current = -1;
		}
	});

	const res = results(f, tours);
	const visible = res.slice(0, shown);

	// Everything that narrows results, as removable chips (search terms included, so nothing is hidden).
	type Chip = {
		key: string;
		label: string;
		patch: Partial<Filters>;
		remount?: boolean;
	};
	const chips: Chip[] = [];
	if (f.q)
		chips.push({
			key: "q",
			label: `“${f.q}”`,
			patch: { q: "" },
			remount: true,
		});
	if (f.from)
		chips.push({
			key: "m",
			label: formatRange(f.from, f.to),
			patch: { from: "", to: "" },
			remount: true,
		});
	else if (f.month)
		chips.push({
			key: "m",
			label: monthLabel(f.month),
			patch: { month: "" },
			remount: true,
		});
	for (const v of f.types)
		chips.push({
			key: `t${v}`,
			label: TYPES.find((o) => o.value === v)?.label || v,
			patch: { types: f.types.filter((x) => x !== v) },
		});
	if (f.dur)
		chips.push({
			key: "d",
			label: DURATIONS.find((o) => o.value === f.dur)?.label || f.dur,
			patch: { dur: "" },
		});
	for (const v of f.regions)
		chips.push({
			key: `r${v}`,
			label: v,
			patch: { regions: f.regions.filter((x) => x !== v) },
		});
	if (f.price < prices.max)
		chips.push({
			key: "p",
			label: `Hasta ${formatMoney(f.price)}`,
			patch: { price: anyPrice },
		});
	if (f.guaranteed)
		chips.push({
			key: "g",
			label: "Salida garantizada",
			patch: { guaranteed: false },
		});
	if (!f.avail)
		chips.push({ key: "a", label: "Incluye agotadas", patch: { avail: true } });
	if (f.area)
		chips.push({ key: "z", label: "Zona del mapa", patch: { area: null } });
	const panelCount = chips.filter(
		(c) => !["q", "m", "z"].includes(c.key),
	).length;
	const clearAll = () => {
		set(
			{
				q: "",
				month: "",
				from: "",
				to: "",
				types: [],
				dur: "",
				regions: [],
				price: anyPrice,
				avail: true,
				guaranteed: false,
				area: null,
			},
			{ remount: true },
		);
		focusCount();
	};
	const clearPanel = () =>
		set({
			types: [],
			dur: "",
			regions: [],
			price: anyPrice,
			avail: true,
			guaranteed: false,
		});

	const priceText = (v: number) =>
		v >= prices.max ? "Cualquier precio" : `Hasta ${formatMoney(v)}`;
	const panel = (
		<>
			<FilterGroup title="Disponibilidad">
				<SwitchRow
					label="Solo con lugar"
					hint={`Para ${people(f.who)}`}
					checked={f.avail}
					onChange={(v) => set({ avail: v })}
				/>
				<SwitchRow
					label="Salida garantizada"
					hint="Sale aunque no se llene"
					checked={f.guaranteed}
					disabled={
						!f.guaranteed &&
						!facetCount(f, "guaranteed", (t) => t.badge === "guaranteed", tours)
					}
					onChange={(v) => set({ guaranteed: v })}
				/>
			</FilterGroup>
			<FilterGroup title="Tipo de experiencia">
				<ChipFacet
					label="Tipo de experiencia"
					multiple
					value={f.types}
					onChange={(types) => set({ types })}
					// Types with nothing to show even unfiltered are left out (as on the home page); ones that
					// other filters empty stay, greyed, so the chips don't move while filters are combined.
					options={TYPES.filter(
						(o) =>
							f.types.includes(o.value) ||
							facetCount(
								BASE,
								"types",
								(t) => t.types.includes(o.value),
								tours,
							),
					).map((o) => ({
						...o,
						count: facetCount(
							f,
							"types",
							(t) => t.types.includes(o.value),
							tours,
						),
					}))}
				/>
			</FilterGroup>
			<FilterGroup title="Duración">
				{/* One at a time; tapping the chosen one again clears it (any duration). */}
				<ChipFacet
					label="Duración"
					value={f.dur ? [f.dur] : []}
					onChange={(v) => set({ dur: (v[0] || "") as Duration })}
					options={DURATIONS.filter(
						(o) =>
							o.value &&
							(f.dur === o.value ||
								facetCount(BASE, "dur", (t) => durOk(t, o.value), tours)),
					).map((o) => ({
						...o,
						count: facetCount(f, "dur", (t) => durOk(t, o.value), tours),
					}))}
				/>
			</FilterGroup>
			<FilterGroup title="Precio por persona" summary={priceText(f.price)}>
				<Slider
					min={prices.min}
					max={prices.max}
					step={100}
					value={[Math.min(f.price, prices.max)]}
					onValueChange={(v) => {
						const p = (v as number[])[0];
						set({ price: p >= prices.max ? anyPrice : p });
					}}
					aria-label="Precio máximo por persona"
					getAriaValueText={(_, v) => priceText(v)}
				/>
			</FilterGroup>
			<FilterGroup title="Región">
				<ChipFacet
					label="Región"
					multiple
					value={f.regions}
					onChange={(regions) => set({ regions })}
					options={regionsOf(tours).map((r) => ({
						value: r,
						label: r,
						count: facetCount(f, "regions", (t) => t.region === r, tours),
					}))}
				/>
			</FilterGroup>
		</>
	);

	// No results: offer the single change that brings most tours back, with how many.
	function emptyState() {
		const options = [
			...chips,
			...(f.avail
				? [
						{
							key: "a+",
							label: "Incluir agotadas",
							patch: { avail: false } as Partial<Filters>,
							verb: true,
						},
					]
				: []),
		]
			.map((c) => ({ c, n: results({ ...f, ...c.patch }, tours).length }))
			.filter((x) => x.n > 0)
			.sort((a, b) => b.n - a.n)
			.slice(0, 2);
		return (
			<Empty>
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<Search />
					</EmptyMedia>
					<EmptyTitle>
						<h3>No hay tours con esta combinación</h3>
					</EmptyTitle>
					<EmptyDescription>
						{options.length
							? "Probá cambiar uno de estos filtros. También podemos armarte una salida a medida."
							: "Probá con otra búsqueda o escribinos: podemos armarte una salida a medida."}
					</EmptyDescription>
				</EmptyHeader>
				<EmptyContent>
					{options.map(({ c, n }) => (
						<Button
							key={c.key}
							variant="outline"
							onClick={() => {
								set(c.patch, { remount: "remount" in c && c.remount });
								focusCount();
							}}
						>
							{"verb" in c ? c.label : `Quitar ${c.label}`} ({n})
						</Button>
					))}
					{chips.length > 1 ? (
						<Button variant="secondary" onClick={clearAll}>
							Limpiar todo
						</Button>
					) : null}
					<WhatsAppButton
						phone={AGENCY.whatsapp}
						message="Hola, busco una salida que no encontré en la web."
					/>
				</EmptyContent>
			</Empty>
		);
	}

	const isMap = f.view === "mapa";
	const selId = res.some((t) => t.id === sel) ? sel : null;
	// Cards show the departure and group total for what is being searched.
	const ctx = { month: f.month, from: f.from, to: f.to, who: f.who };
	// Choosing a pin reveals its card in the list beside the map (desktop; on phones the list is below).
	const selectPin = (id: string | null) => {
		setSel(id);
		if (!id || !window.matchMedia("(min-width: 1024px)").matches) return;
		const reduce = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
		document.getElementById(`row-${id}`)?.scrollIntoView({
			block: "nearest",
			behavior: reduce ? "auto" : "smooth",
		});
	};
	const countText = plural(res.length, "tour", "tours");

	const mapItems = res.map((t) => ({
		id: t.id,
		lat: t.lat,
		lng: t.lng,
		title: t.title,
		soldOut: t.soldOut,
		label: t.soldOut ? "Agotado" : formatMoney(t.price),
	}));
	const resultsFor = (body: ReactNode) => (res.length ? body : emptyState());

	return (
		<Page current="salidas" mainClass={cn(isMap && "max-lg:pb-0")}>
			{/* Map view: the map is the page, so the title steps aside. Below desktop the page is exactly
			    one screen (search, toolbar, then the map to the bottom edge): no page scroll to fight the map's
			    pan, and the list is one tap away on "Ver lista". */}
			<div
				className={cn(
					"container-page",
					isMap &&
						"max-lg:flex max-lg:min-h-[calc(100dvh-var(--spacing-header))] max-lg:flex-col",
				)}
			>
				<div
					className={cn("flex flex-col gap-6 pt-12", isMap && "pt-4 lg:pt-6")}
				>
					<H1 className={cn(isMap && "sr-only")}>Salidas</H1>
					<SearchBar
						key={barKey}
						collapsible
						suggestions={suggestions(tours)}
						values={{
							where: f.q,
							month: f.month,
							from: f.from,
							to: f.to,
							who: String(f.who),
						}}
						when={whenInfo(f, tours)}
						onSearch={(v) => {
							set({
								q: v.where,
								month: v.month,
								from: v.from,
								to: v.to,
								who: Number(v.who) || 2,
							});
							focusCount();
						}}
						onSelectSuggestion={(o) =>
							o.value &&
							navigate({ to: "/tours/$slug", params: { slug: o.value } })
						}
					/>
				</div>
				<div
					className={cn(
						"mt-8 flex min-h-control-sm flex-col items-stretch justify-between gap-x-4 gap-y-3 md:mt-12 md:flex-row md:flex-wrap md:items-center",
						isMap && "mt-4 md:mt-6",
					)}
				>
					<h2
						id="srch-count"
						ref={countRef}
						tabIndex={-1}
						aria-live="polite"
						className="font-semibold outline-none"
					>
						{countText}
						<span className="font-normal text-muted-foreground">
							{f.avail ? ` con lugar para ${people(f.who)}` : ""}
						</span>
					</h2>
					<div className="flex flex-wrap items-center gap-2 max-md:*:flex-auto">
						<Button
							id="filtros-btn"
							variant="outline"
							size="sm"
							className={cn(!isMap && "lg:hidden")}
							aria-haspopup="dialog"
							onClick={() => setSheetOpen(true)}
						>
							<SlidersHorizontal data-icon="inline-start" />
							Filtros
							{panelCount ? (
								<span
									className="grid h-5 min-w-5 place-items-center rounded-pill bg-foreground px-1 text-xs font-semibold text-background"
									role="img"
									aria-label={`${panelCount} activos`}
								>
									{panelCount}
								</span>
							) : null}
						</Button>
						<ToggleGroup
							variant="segment"
							aria-label="Vista"
							// Below desktop the floating "Ver mapa / Ver lista" button switches views.
							className="max-lg:hidden"
							value={[f.view]}
							onValueChange={(v) =>
								v.length && set({ view: v[0] as Filters["view"] })
							}
						>
							<ToggleGroupItem value="lista" className="px-4">
								<List /> Lista
							</ToggleGroupItem>
							<ToggleGroupItem value="mapa" className="px-4">
								<MapIcon /> Mapa
							</ToggleGroupItem>
						</ToggleGroup>
						<div className="flex items-center gap-2">
							<span
								id="sort-l"
								className="text-small text-muted-foreground max-md:sr-only"
							>
								Ordenar por
							</span>
							<Select
								items={SORTS}
								value={f.sort}
								onValueChange={(v) => v && set({ sort: v as Sort })}
							>
								<SelectTrigger
									size="sm"
									aria-labelledby="sort-l"
									className="max-md:w-full"
								>
									<SelectValue />
								</SelectTrigger>
								<SelectContent align="end">
									{SORTS.map((o) => (
										<SelectItem key={o.value} value={o.value}>
											{o.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					</div>
				</div>
				<ActiveFilters
					className="mt-4"
					items={chips.map(
						(c): ActiveFilter => ({
							key: c.key,
							label: c.label,
							onRemove: () => {
								set(c.patch, { remount: c.remount });
								focusCount();
							},
						}),
					)}
					onClear={clearAll}
				/>
				{isMap ? (
					// Map view: compact list beside a sticky map; filters move to the sheet.
					<div className="mt-4 grid flex-1 grid-cols-1 items-start gap-6 max-lg:flex max-lg:flex-col md:mt-6 lg:grid-cols-[var(--spacing-aside)_minmax(0,1fr)]">
						<section aria-label="Resultados" className="min-w-0 max-lg:hidden">
							{resultsFor(
								<div className="flex flex-col gap-3">
									{res.map((t) => (
										<div key={t.id} id={`row-${t.id}`} className="scroll-my-6">
											<TourCardFor
												tour={t}
												search={ctx}
												layout="row"
												tag={null}
												active={t.id === hov || t.id === selId}
												onMouseEnter={() => setHov(t.id)}
												onMouseLeave={() => setHov(null)}
												onFocus={() => setHov(t.id)}
												onBlur={() => setHov(null)}
											/>
										</div>
									))}
								</div>,
							)}
						</section>
						{/* --map-bottom keeps the pin card clear of the floating "Ver lista" button. */}
						<div className="relative -mx-(--gutter-page) min-h-80 self-stretch max-lg:grid max-lg:flex-1 [--map-bottom:--spacing(16)] md:mx-0 md:mb-4 lg:sticky lg:top-6 lg:mb-0 lg:h-[calc(100dvh-var(--spacing)*12)] lg:min-h-130 lg:[--map-bottom:0px] max-md:*:rounded-none max-md:*:shadow-none">
							<TourMap
								items={mapItems}
								selectedId={selId}
								hoveredId={hov}
								onSelect={selectPin}
								onHover={setHov}
								preserveView={!!f.area}
								initialArea={f.area}
								onAreaSearch={(b) => {
									set({ area: b });
									focusCount();
								}}
								empty={
									f.area ? (
										// Searching an empty area is never a dead end.
										<div className="flex flex-col items-center gap-3">
											<p>No hay tours en esta zona con estos filtros.</p>
											<Button
												size="sm"
												variant="outline"
												onClick={() => {
													set({ area: null });
													focusCount();
												}}
											>
												Ver todo Uruguay
											</Button>
										</div>
									) : (
										"No hay tours con estos filtros."
									)
								}
								renderPopup={(it) => {
									const t = tours.find((x) => x.id === it.id) || tours[0];
									return (
										<TourCardFor
											tour={t}
											search={ctx}
											layout="row"
											tag={null}
										/>
									);
								}}
							/>
						</div>
					</div>
				) : (
					<div className="mt-6 grid grid-cols-1 items-start gap-12 lg:grid-cols-[var(--spacing-sidebar)_minmax(0,1fr)]">
						<aside
							aria-label="Filtros"
							ref={sideRef}
							// Sticky without its own scrollbar: see useStickySide.
							className="sticky hidden self-start lg:block"
							style={{ top: sideTop }}
						>
							<div className="mb-4 flex h-control-sm items-center justify-between gap-4">
								<h2 className="font-display text-h3">Filtros</h2>
								{panelCount ? (
									<Button
										variant="link"
										className="text-small"
										onClick={clearPanel}
									>
										Limpiar
									</Button>
								) : null}
							</div>
							{panel}
						</aside>
						<section
							aria-label="Resultados"
							className="flex min-w-0 flex-col gap-6"
						>
							{resultsFor(
								<>
									<div
										ref={gridRef}
										className="grid grid-cols-[repeat(auto-fill,minmax(264px,1fr))] gap-6"
									>
										{visible.map((t) => (
											<TourCardFor key={t.id} tour={t} search={ctx} />
										))}
									</div>
									{res.length > PAGE ? (
										<div className="mt-6 flex flex-col items-center gap-3">
											<p className="text-small text-muted-foreground">
												Mostrando {visible.length} de {res.length}
											</p>
											{visible.length < res.length ? (
												<Button
													variant="outline"
													onClick={() => {
														firstNew.current = visible.length;
														setShown(shown + PAGE);
													}}
												>
													Mostrar{" "}
													{plural(
														Math.min(PAGE, res.length - visible.length),
														"tour más",
														"tours más",
													)}
												</Button>
											) : null}
										</div>
									) : null}
								</>,
							)}
						</section>
					</div>
				)}
				{/* Phones and tablets: switch views from anywhere, without scrolling back to the toolbar. */}
				<Button
					variant="secondary"
					className="fixed bottom-[max(--spacing(4),env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 shadow-lift lg:hidden"
					onClick={() => {
						set({ view: isMap ? "lista" : "mapa" });
						// The map view is one screen from the top of the page; the list starts at its count.
						if (isMap) countRef.current?.scrollIntoView({ block: "start" });
						else window.scrollTo({ top: 0 });
					}}
				>
					{isMap ? (
						<List data-icon="inline-start" />
					) : (
						<MapIcon data-icon="inline-start" />
					)}
					{isMap ? "Ver lista" : "Ver mapa"}
				</Button>
				<FilterSheet
					open={sheetOpen}
					triggerId="filtros-btn"
					onClose={() => setSheetOpen(false)}
					onClear={clearPanel}
					canClear={panelCount > 0}
					applyLabel={`Ver ${plural(res.length, "tour", "tours")}`}
				>
					{panel}
				</FilterSheet>
			</div>
		</Page>
	);
}
