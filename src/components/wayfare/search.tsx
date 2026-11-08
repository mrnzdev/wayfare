import { ArrowRight, ChevronDownIcon, Search, X } from "lucide-react";
import {
	type ReactNode,
	useEffect,
	useId,
	useMemo,
	useState,
	useSyncExternalStore,
} from "react";
import { Button } from "#/components/ui/button";
import { Calendar } from "#/components/ui/calendar";
import {
	Combobox,
	ComboboxCollection,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxGroup,
	ComboboxInput,
	ComboboxItem,
	ComboboxLabel,
	ComboboxList,
} from "#/components/ui/combobox";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "#/components/ui/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import {
	Sheet,
	SheetContent,
	SheetFooter,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { cn } from "#/lib/utils";
import { Icon, type IconName } from "./icons";
import {
	cap,
	dateToIso,
	formatRange,
	isoToDate,
	normalize,
	plural,
} from "./lib";

export type ComboboxOption = {
	label: string;
	group?: string;
	icon?: IconName;
	hint?: string;
	keywords?: string;
	value?: string;
};

type Group = { value: string; items: ComboboxOption[] };

function groupOptions(options: ComboboxOption[]): Group[] {
	const groups: Group[] = [];
	for (const o of options) {
		const g = o.group || "";
		if (!groups.length || groups[groups.length - 1].value !== g)
			groups.push({ value: g, items: [] });
		groups[groups.length - 1].items.push(o);
	}
	return groups;
}

// Bold the part of a suggestion that matches what was typed.
function Highlight(p: { text: string; query: string }) {
	const q = normalize(p.query.trim());
	const i = q ? normalize(p.text).indexOf(q) : -1;
	if (i < 0) return p.text;
	return (
		<>
			{p.text.slice(0, i)}
			<b className="font-bold text-foreground">
				{p.text.slice(i, i + q.length)}
			</b>
			{p.text.slice(i + q.length)}
		</>
	);
}

// Destination autocomplete (shadcn Combobox on Base UI): grouped suggestions, matching on
// label and keywords. Free text is allowed, so searching what was typed always works.
export function DestinationCombobox(p: {
	options: ComboboxOption[];
	id?: string;
	value: string;
	onValueChange: (v: string) => void;
	onSelect?: (o: ComboboxOption) => void;
	placeholder?: string;
	max?: number;
	className?: string;
}) {
	const groups = useMemo(() => groupOptions(p.options), [p.options]);
	const max = p.max || 8;
	return (
		<Combobox<ComboboxOption>
			items={groups}
			inputValue={p.value}
			onInputValueChange={(v) => p.onValueChange(v)}
			onValueChange={(o) => {
				if (o) p.onSelect?.(o);
			}}
			itemToStringLabel={(o) => o.label}
			filter={(o, q) => {
				const n = normalize(q.trim());
				return (
					!n ||
					normalize(o.label).includes(n) ||
					normalize(o.keywords).includes(n)
				);
			}}
			limit={max}
		>
			<ComboboxInput
				id={p.id}
				placeholder={p.placeholder}
				showTrigger={false}
				className={p.className}
			/>
			<ComboboxContent className="min-w-[min(400px,var(--available-width))]">
				<ComboboxEmpty>
					Sin sugerencias para “{p.value.trim()}”. Buscá igual para ver
					resultados.
				</ComboboxEmpty>
				<ComboboxList>
					{(group: Group) => (
						<ComboboxGroup
							key={group.value}
							items={group.items}
							className="not-first:mt-1 not-first:border-t not-first:pt-1"
						>
							{group.value ? (
								<ComboboxLabel>{group.value}</ComboboxLabel>
							) : null}
							<ComboboxCollection>
								{(o: ComboboxOption) => (
									<ComboboxItem key={o.label} value={o}>
										<Icon
											name={o.icon || "pin"}
											className="size-4 text-muted-foreground"
										/>
										<span className="min-w-0 flex-1 truncate">
											<Highlight text={o.label} query={p.value} />
										</span>
										{o.hint ? (
											<span className="text-small whitespace-nowrap text-muted-foreground">
												{o.hint}
											</span>
										) : null}
									</ComboboxItem>
								)}
							</ComboboxCollection>
						</ComboboxGroup>
					)}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}

// The next 12 months, grouped by year for the month chips.
function monthItems() {
	const fmt = new Intl.DateTimeFormat("es-UY", { month: "short" });
	const long = new Intl.DateTimeFormat("es-UY", {
		month: "long",
		year: "numeric",
	});
	const d = new Date();
	d.setDate(1);
	return Array.from({ length: 12 }, () => {
		const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
		const item = {
			value,
			year: d.getFullYear(),
			short: fmt.format(d).replace(".", ""),
			label: cap(long.format(d)),
		};
		d.setMonth(d.getMonth() + 1);
		return item;
	});
}

export type WhenValue = { month: string; from: string; to: string };
export type WhenInfo = {
	/** How many results a choice of dates gives; months with none are disabled. */
	count: (w: Partial<WhenValue>) => number;
	/** Days with a departure that has room for the group: marked on the calendar. */
	days: string[];
};
// "…: 3 salidas entran completas" (the whole trip, from departure to return, fits in the dates).
const fits = (n?: number) =>
	n === undefined
		? ""
		: n === 0
			? ": ninguna salida entra completa"
			: n === 1
				? ": 1 salida entra completa"
				: `: ${n} salidas entran completas`;
const NO_WHEN: WhenValue = { month: "", from: "", to: "" };

function whenLabel(w: WhenValue) {
	if (w.from) return formatRange(w.from, w.to);
	if (w.month) return monthItems().find((m) => m.value === w.month)?.label;
	return "Cualquier fecha";
}

/**
 * "Cuándo": a month (flexible) or exact dates. Months show how many results they have;
 * the calendar marks the days with departures.
 */
export function WhenField(p: {
	value: WhenValue;
	onChange: (w: WhenValue) => void;
	info?: WhenInfo;
	labelledBy?: string;
	className?: string;
}) {
	const [open, setOpen] = useState(false);
	const [tab, setTab] = useState(p.value.from ? "fechas" : "mes");
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const months = monthItems();
	const years = [...new Set(months.map((m) => m.year))];
	const count = (w: Partial<WhenValue>) => p.info?.count(w);
	const days = new Set(p.info?.days);
	const n = p.value.from ? count(p.value) : undefined;
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				aria-labelledby={p.labelledBy}
				className={cn(
					"flex cursor-pointer items-center justify-between gap-2 text-left outline-none",
					p.className,
				)}
			>
				<span className="truncate">{whenLabel(p.value)}</span>
				<ChevronDownIcon className="pointer-events-none size-4 shrink-0 text-muted-foreground" />
			</PopoverTrigger>
			<PopoverContent
				align="start"
				sideOffset={12}
				className="w-auto max-w-[calc(100vw-2*var(--gutter-page))] gap-4 p-4"
			>
				<ToggleGroup
					variant="segment"
					aria-label="Cómo elegir la fecha"
					className="w-full *:flex-1"
					value={[tab]}
					onValueChange={(v) => v[0] && setTab(v[0] as string)}
				>
					<ToggleGroupItem value="mes">Por mes</ToggleGroupItem>
					<ToggleGroupItem value="fechas">Fechas exactas</ToggleGroupItem>
				</ToggleGroup>
				{tab === "mes" ? (
					<div className="flex w-[296px] max-w-full flex-col gap-4">
						{years.map((y) => (
							<div key={y} className="flex flex-col gap-2">
								<span className="type-label text-muted-foreground">{y}</span>
								<ToggleGroup
									variant="chip"
									size="sm"
									aria-label={`Meses de ${y}`}
									className="flex-wrap"
									value={p.value.month ? [p.value.month] : []}
									onValueChange={(v) => {
										p.onChange({ ...NO_WHEN, month: (v[0] as string) || "" });
										if (v[0]) setOpen(false);
									}}
								>
									{months
										.filter((m) => m.year === y)
										.map((m) => {
											const c = count({ month: m.value });
											const on = p.value.month === m.value;
											return (
												<ToggleGroupItem
													key={m.value}
													value={m.value}
													aria-label={`${m.label}${c === undefined ? "" : `, ${plural(c, "salida", "salidas")}`}`}
													disabled={c === 0 && !on}
													className="group/chip"
												>
													{cap(m.short)}
													{c === undefined ? null : (
														<span className="text-xs text-muted-foreground tabular-nums group-data-pressed/chip:text-background/70">
															{c}
														</span>
													)}
												</ToggleGroupItem>
											);
										})}
								</ToggleGroup>
							</div>
						))}
					</div>
				) : (
					<div className="flex flex-col gap-3">
						<Calendar
							mode="range"
							resetOnSelect
							className="p-0"
							selected={
								p.value.from
									? {
											from: isoToDate(p.value.from),
											to: p.value.to ? isoToDate(p.value.to) : undefined,
										}
									: undefined
							}
							onSelect={(r) =>
								p.onChange({
									month: "",
									from: r?.from ? dateToIso(r.from) : "",
									// No return day yet: the search treats it as that one day.
									to: r?.to ? dateToIso(r.to) : "",
								})
							}
							defaultMonth={p.value.from ? isoToDate(p.value.from) : today}
							startMonth={today}
							endMonth={new Date(today.getFullYear(), today.getMonth() + 11)}
							disabled={{ before: today }}
							modifiers={{
								departure: (d) => days.has(dateToIso(d)),
							}}
							modifiersClassNames={{
								departure:
									"before:pointer-events-none before:absolute before:bottom-1 before:left-1/2 before:z-20 before:size-1 before:-translate-x-1/2 before:rounded-full before:bg-brand data-[selected=true]:before:bg-primary-foreground",
							}}
							labels={{
								labelDayButton: (d, m) => {
									const iso = dateToIso(d);
									return [
										`${m.today ? "Hoy, " : ""}${d.toLocaleDateString("es-UY", { weekday: "long", day: "numeric", month: "long" })}`,
										days.has(iso) ? "hay salidas" : "",
										m.selected ? "elegido" : "",
									]
										.filter(Boolean)
										.join(", ");
								},
							}}
							footer={
								<p className="pt-3 text-small text-muted-foreground">
									{p.value.from
										? `${formatRange(p.value.from, p.value.to)}${fits(n)}`
										: "Elegí el día de ida y el de vuelta."}
								</p>
							}
						/>
						<p className="flex items-center gap-2 text-small text-muted-foreground">
							<span aria-hidden className="size-1.5 rounded-full bg-brand" />
							Hay salidas ese día
						</p>
					</div>
				)}
				<div className="flex items-center justify-between gap-3 border-t pt-3">
					<Button
						variant="link"
						className="text-small"
						disabled={!p.value.month && !p.value.from}
						onClick={() => p.onChange(NO_WHEN)}
					>
						Cualquier fecha
					</Button>
					<Button size="sm" onClick={() => setOpen(false)}>
						Listo
					</Button>
				</div>
			</PopoverContent>
		</Popover>
	);
}

export type SearchValues = { where: string; who: string } & WhenValue;

// One pill bar with three labelled fields (Destino, Cuándo, Personas) and the search button.
export function SearchBar(p: {
	onSearch?: (v: SearchValues) => void;
	suggestions?: ComboboxOption[];
	values?: Partial<SearchValues>;
	/** Counts and departure days for the "Cuándo" picker. */
	when?: WhenInfo;
	onSelectSuggestion?: (o: ComboboxOption) => void;
	placeholder?: string;
	cta?: string;
	/** Phones: a one-line summary of the search that opens the full bar, so results stay in view. */
	collapsible?: boolean;
	className?: string;
}) {
	const v = p.values || {};
	const [expanded, setExpanded] = useState(false);
	const id = useId();
	const [where, setWhere] = useState(v.where || "");
	const [when, setWhen] = useState<WhenValue>({
		month: v.month || "",
		from: v.from || "",
		to: v.to || "",
	});
	const [who, setWho] = useState(v.who || "2");
	const people = Array.from({ length: 10 }, (_, i) => ({
		value: String(i + 1),
		label: plural(i + 1, "persona", "personas"),
	}));
	function submit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		p.onSearch?.({ where: where.trim(), who, ...when });
		setExpanded(false);
	}
	const collapsed = p.collapsible && !expanded;
	// Opening the bar removes its summary button: hand focus to the first field once it shows.
	useEffect(() => {
		if (expanded) document.getElementById(`${id}-where`)?.focus();
	}, [expanded, id]);
	// Each field is a rounded well inside the bar; the whole well highlights on hover and focus.
	const field =
		"flex min-w-0 flex-[1_1_168px] flex-col justify-center rounded-[24px] px-6 h-control-md transition-colors hover:bg-muted focus-within:bg-muted focus-within:shadow-[inset_0_0_0_2px_var(--focus)] max-lg:rounded-[calc(var(--radius-lg)-var(--spacing))] max-md:basis-full";
	const label = "type-label cursor-pointer text-muted-foreground";
	const bare =
		"h-auto w-full rounded-none border-0 bg-transparent p-0 text-body font-medium shadow-none hover:border-0 focus-visible:outline-none data-[size=default]:h-auto data-[size=default]:rounded-none data-[size=default]:px-0";
	return (
		<>
			{collapsed ? (
				<button
					type="button"
					className={cn(
						"flex h-control-lg w-full items-center gap-3 rounded-pill bg-card px-5 text-left shadow-[inset_0_0_0_1px_var(--line),var(--shadow-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:hidden",
						p.className,
					)}
					onClick={() => setExpanded(true)}
				>
					<Search
						className="size-5 shrink-0 text-muted-foreground"
						aria-hidden
					/>
					<span className="flex min-w-0 flex-col">
						<span className="sr-only">Cambiar búsqueda: </span>
						<span className="truncate font-semibold">
							{where.trim() || "Cualquier destino"}
						</span>
						<span className="truncate text-small text-muted-foreground">
							{whenLabel(when)} · {plural(Number(who), "persona", "personas")}
						</span>
					</span>
				</button>
			) : null}
			{/* biome-ignore lint/a11y/useSemanticElements: role="search" on the form is the widely supported equivalent of <search> */}
			<form
				className={cn(
					"flex flex-wrap items-stretch gap-1 rounded-[28px] bg-card p-1 shadow-[inset_0_0_0_1px_var(--line),var(--shadow-raised)] max-lg:rounded-lg",
					collapsed && "max-md:hidden",
					p.className,
				)}
				onSubmit={submit}
				role="search"
				aria-label="Buscar tours"
			>
				<div className={cn(field, "cursor-text")}>
					<label htmlFor={`${id}-where`} className={label}>
						Destino
					</label>
					<DestinationCombobox
						id={`${id}-where`}
						options={p.suggestions || []}
						value={where}
						onValueChange={setWhere}
						onSelect={p.onSelectSuggestion}
						placeholder={p.placeholder || "Destino o tour"}
						className={cn(
							bare,
							"has-[[data-slot=input-group-control]:focus-visible]:outline-none *:data-[slot=input-group-control]:px-0",
						)}
					/>
				</div>
				<div className={field}>
					<span id={`${id}-when`} className={label}>
						Cuándo
					</span>
					<WhenField
						value={when}
						onChange={setWhen}
						info={p.when}
						labelledBy={`${id}-when`}
						className={bare}
					/>
				</div>
				<div className={field}>
					<span id={`${id}-who`} className={label}>
						Personas
					</span>
					<Select
						items={people}
						value={who}
						onValueChange={(x) => x && setWho(x as string)}
					>
						<SelectTrigger
							aria-labelledby={`${id}-who`}
							className={cn(bare, "justify-between")}
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent alignItemWithTrigger={false}>
							{people.map((n) => (
								<SelectItem key={n.value} value={n.value}>
									{n.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				{/* Below desktop the button takes its own full row so nothing sits alone */}
				<Button type="submit" className="max-lg:basis-full">
					{p.cta || "Buscar"}
					<ArrowRight data-icon="inline-end" />
				</Button>
			</form>
		</>
	);
}

export function FilterGroup(p: {
	title: ReactNode;
	/** The group's current value, shown beside the title (e.g. "Hasta U$S 600"). */
	summary?: ReactNode;
	children?: ReactNode;
	className?: string;
}) {
	const id = useId();
	return (
		<section
			className={cn(
				"border-t py-5 first:border-t-0 first:pt-0 last:pb-0",
				p.className,
			)}
			aria-labelledby={id}
		>
			<div className="mb-3 flex items-baseline justify-between gap-3">
				<h3 id={id} className="font-semibold">
					{p.title}
				</h3>
				{p.summary ? (
					<span className="text-small text-muted-foreground tabular-nums">
						{p.summary}
					</span>
				) : null}
			</div>
			<div className="flex flex-col">{p.children}</div>
		</section>
	);
}

export type ActiveFilter = { key: string; label: string; onRemove: () => void };
export function ActiveFilters(p: {
	items: ActiveFilter[];
	onClear?: () => void;
	className?: string;
}) {
	if (!p.items.length) return null;
	return (
		<section
			className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", p.className)}
			aria-label="Filtros aplicados"
		>
			<ul className="flex flex-wrap gap-2">
				{p.items.map((it) => (
					<li key={it.key}>
						<Button
							variant="secondary"
							size="sm"
							className="pr-3 font-medium hover:bg-background hover:text-foreground hover:ring-[1.5px] hover:ring-foreground hover:ring-inset"
							aria-label={`Quitar filtro: ${it.label}`}
							onClick={it.onRemove}
						>
							{it.label}
							<X data-icon="inline-end" className="size-4" />
						</Button>
					</li>
				))}
			</ul>
			{p.onClear && p.items.length > 1 ? (
				<Button variant="link" className="text-small" onClick={p.onClear}>
					Limpiar todo
				</Button>
			) : null}
		</section>
	);
}

function subscribeDesktop(cb: () => void) {
	const mq = window.matchMedia("(min-width: 1024px)");
	mq.addEventListener("change", cb);
	return () => mq.removeEventListener("change", cb);
}
function useDesktop() {
	return useSyncExternalStore(
		subscribeDesktop,
		() => window.matchMedia("(min-width: 1024px)").matches,
		() => false,
	);
}

// Filters as a modal Sheet: bottom sheet on phones, side panel on desktop. Results update live.
export function FilterSheet(p: {
	open: boolean;
	onClose: () => void;
	title?: string;
	children?: ReactNode;
	onClear?: () => void;
	canClear?: boolean;
	applyLabel?: string;
	triggerId?: string;
}) {
	const desktop = useDesktop();
	return (
		<Sheet open={p.open} onOpenChange={(o) => !o && p.onClose()}>
			<SheetContent
				side={desktop ? "right" : "bottom"}
				// Return focus to the opener (the sheet is opened from outside, not by a SheetTrigger).
				finalFocus={() =>
					(p.triggerId && document.getElementById(p.triggerId)) || true
				}
			>
				<SheetHeader>
					<SheetTitle>{p.title || "Filtros"}</SheetTitle>
				</SheetHeader>
				<div className="flex-1 overflow-auto px-6 py-6">{p.children}</div>
				<SheetFooter className="flex-row pb-[max(--spacing(4),env(safe-area-inset-bottom))]">
					{p.onClear ? (
						<Button
							variant="outline"
							onClick={p.onClear}
							disabled={!p.canClear}
						>
							Limpiar
						</Button>
					) : null}
					<Button className="flex-1" onClick={p.onClose}>
						{p.applyLabel || "Ver resultados"}
					</Button>
				</SheetFooter>
			</SheetContent>
		</Sheet>
	);
}
