// The tour's route: its stops (placed on the map the site shows) and what happens each day.
import { ClientOnly } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { lazy, type ReactNode, Suspense, useState } from "react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Skeleton } from "#/components/ui/skeleton";
import { Textarea } from "#/components/ui/textarea";
import { plural } from "#/components/wayfare";
import { parsePosition, type TourContent } from "#/lib/catalog";
import type { Errors } from "#/lib/tour-input";
import { F, Group } from "./parts";

const RouteMapGL = lazy(() => import("#/components/wayfare/RouteMapGL"));

// Stops have an id while editing, so days follow theirs when the order changes.
type Stop = { id: string; name: string; day: string; position: string };
type Day = {
	id: string;
	stopId: string;
	place: string;
	title: string;
	text: string;
	stay: string;
};
export type Route = { stops: Stop[]; days: Day[] };

export function routeFrom(c?: TourContent): Route {
	const stops = (c?.stops ?? []).map((s, i) => ({
		id: `s${i}`,
		name: s.name,
		day: s.day ?? "",
		position: `${s.lat}, ${s.lng}`,
	}));
	return {
		stops,
		days: (c?.itinerary ?? []).map((d, i) => ({
			id: `d${i}`,
			stopId: stops[d.stop]?.id ?? "",
			// Only when it says something other than the stop's name, so renaming the stop renames the day.
			place: d.place === stops[d.stop]?.name ? "" : (d.place ?? ""),
			title: d.title,
			text: d.text ?? "",
			stay: d.stay ?? "",
		})),
	};
}

/** As the server takes it: each day points at its stop by position in the list. */
export const routeInput = ({ stops, days }: Route) => ({
	stops: stops.map(({ id: _, ...s }) => s),
	itinerary: days.map(({ id: _, stopId, ...d }) => ({
		...d,
		stop: stops.findIndex((s) => s.id === stopId),
	})),
});

const move = <T,>(list: T[], from: number, to: number) => {
	const out = [...list];
	out.splice(to, 0, ...out.splice(from, 1));
	return out;
};

/** One item of a list that can be reordered: its number, its fields, and up / down / remove. */
function Item(p: {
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

export function RouteEditor(p: {
	value: Route;
	/** `restructured`: items were added, moved or removed, so errors no longer match their rows. */
	onChange: (r: Route, restructured?: boolean) => void;
	errors: Errors;
	/** How long the trip is, to say when days are missing. */
	tripDays: number;
}) {
	const { stops, days } = p.value;
	const [activeId, setActiveId] = useState(stops[0]?.id ?? "");
	const active = Math.max(
		0,
		stops.findIndex((s) => s.id === activeId),
	);
	const patchStop = (id: string, patch: Partial<Stop>) =>
		p.onChange({
			days,
			stops: stops.map((s) => (s.id === id ? { ...s, ...patch } : s)),
		});
	const patchDay = (id: string, patch: Partial<Day>) =>
		p.onChange({
			stops,
			days: days.map((d) => (d.id === id ? { ...d, ...patch } : d)),
		});

	// Stops without a position yet aren't on the map; the rest keep their number.
	const placed = stops.flatMap((s, i) => {
		const pos = parsePosition(s.position);
		return pos ? [{ id: s.id, name: s.name, ...pos, number: i + 1 }] : [];
	});

	function removeStop(s: Stop) {
		const i = stops.indexOf(s);
		const heir = stops[i - 1] ?? stops[i + 1];
		const moved = days.filter((d) => d.stopId === s.id).length;
		p.onChange(
			{
				stops: stops.filter((x) => x !== s),
				days: days.map((d) =>
					d.stopId === s.id ? { ...d, stopId: heir.id } : d,
				),
			},
			true,
		);
		setActiveId(heir.id);
		if (moved)
			toast(
				`${plural(moved, "día pasó", "días pasaron")} a ${heir.name || "la parada de al lado"}.`,
			);
	}
	function addStop() {
		const id = crypto.randomUUID();
		p.onChange(
			{ days, stops: [...stops, { id, name: "", day: "", position: "" }] },
			true,
		);
		setActiveId(id);
	}
	function addDay() {
		p.onChange(
			{
				stops,
				days: [
					...days,
					{
						id: crypto.randomUUID(),
						stopId: days.at(-1)?.stopId ?? stops[0]?.id ?? "",
						place: "",
						title: "",
						text: "",
						stay: "",
					},
				],
			},
			true,
		);
	}

	const stopItems = stops.map((s, i) => ({
		value: s.id,
		label: s.name || `Parada ${i + 1}`,
	}));
	const current = stops[active];
	const height = 320;
	const placeholder = <Skeleton className="rounded-none" style={{ height }} />;
	return (
		<div>
			<Group
				title="Paradas"
				hint="El recorrido del mapa, en orden. Elegí una parada y tocá el mapa para ubicarla, o arrastrá su pin."
			>
				<div className="col-span-2 flex min-w-0 flex-col gap-3">
					<div className="overflow-hidden rounded-lg border bg-muted">
						<ClientOnly fallback={placeholder}>
							<Suspense fallback={placeholder}>
								<RouteMapGL
									stops={placed}
									active={placed.findIndex((s) => s.id === current?.id)}
									onStopSelect={(i) => setActiveId(placed[i].id)}
									onPlace={(pos, i) => {
										const id = i === undefined ? current?.id : placed[i].id;
										if (!id) return;
										setActiveId(id);
										patchStop(id, {
											position: `${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)}`,
										});
									}}
									height={height}
								/>
							</Suspense>
						</ClientOnly>
					</div>
					{current ? (
						<p className="text-small text-muted-foreground" aria-live="polite">
							Tocar el mapa ubica la parada {active + 1}
							{current.name ? `, ${current.name}` : ""}.
						</p>
					) : null}
					{p.errors.stops ? (
						<p className="text-small text-danger">{p.errors.stops}</p>
					) : null}
					<ol className="flex flex-col gap-3">
						{stops.map((s, i) => {
							const err = (k: string) => p.errors[`stops.${i}.${k}`];
							return (
								<Item
									key={s.id}
									label={`Parada ${i + 1}`}
									marker={
										<button
											type="button"
											aria-pressed={i === active}
											aria-label={`Ubicar la parada ${i + 1} en el mapa`}
											onClick={() => setActiveId(s.id)}
											className="relative grid size-7 cursor-pointer place-items-center rounded-full bg-foreground text-small font-semibold text-background transition-colors duration-150 after:absolute after:-inset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-brand aria-pressed:text-on-brand"
										>
											{i + 1}
										</button>
									}
									index={i}
									count={stops.length}
									onMove={(to) =>
										p.onChange({ days, stops: move(stops, i, to) }, true)
									}
									onRemove={stops.length > 1 ? () => removeStop(s) : undefined}
									onFocus={() => setActiveId(s.id)}
								>
									<F
										label="Nombre"
										error={err("name")}
										className="max-sm:col-span-2"
									>
										{(id, d) => (
											<Input
												id={id}
												aria-describedby={d}
												aria-invalid={!!err("name") || undefined}
												placeholder="Carmelo"
												value={s.name}
												onChange={(e) =>
													patchStop(s.id, { name: e.target.value })
												}
											/>
										)}
									</F>
									<F
										label="Cuándo"
										error={err("day")}
										className="max-sm:col-span-2"
									>
										{(id, d) => (
											<Input
												id={id}
												aria-describedby={d}
												aria-invalid={!!err("day") || undefined}
												placeholder="Salida, Día 1, Días 2–3…"
												value={s.day}
												onChange={(e) =>
													patchStop(s.id, { day: e.target.value })
												}
											/>
										)}
									</F>
									<F
										label="Coordenadas"
										error={err("position")}
										hint="Se completan al tocar el mapa. También podés pegarlas de Google Maps."
										className="col-span-2"
									>
										{(id, d) => (
											<Input
												id={id}
												aria-describedby={d}
												aria-invalid={!!err("position") || undefined}
												placeholder="-34.0000, -58.2840"
												value={s.position}
												onChange={(e) =>
													patchStop(s.id, { position: e.target.value })
												}
											/>
										)}
									</F>
								</Item>
							);
						})}
					</ol>
					<Button
						type="button"
						size="sm"
						variant="outline"
						className="w-fit"
						disabled={stops.length >= 20}
						onClick={addStop}
					>
						<Plus data-icon="inline-start" />
						Agregar parada
					</Button>
				</div>
			</Group>
			<Group
				title="Día por día"
				hint="Qué pasa cada día. En la página, el día se marca al tocar su parada en el mapa."
			>
				<div className="col-span-2 flex min-w-0 flex-col gap-3">
					{days.length !== p.tripDays ? (
						<p className="text-small text-muted-foreground">
							El tour dura {plural(p.tripDays, "día", "días")} y{" "}
							{days.length
								? `hay ${plural(days.length, "cargado", "cargados")}.`
								: "todavía no hay ninguno cargado."}
						</p>
					) : null}
					{p.errors.itinerary ? (
						<p className="text-small text-danger">{p.errors.itinerary}</p>
					) : null}
					<ol className="flex flex-col gap-3">
						{days.map((day, i) => {
							const err = (k: string) => p.errors[`itinerary.${i}.${k}`];
							const stopName = stops.find((s) => s.id === day.stopId)?.name;
							return (
								<Item
									key={day.id}
									label={`Día ${i + 1}`}
									index={i}
									count={days.length}
									onMove={(to) =>
										p.onChange({ stops, days: move(days, i, to) }, true)
									}
									onRemove={() =>
										p.onChange(
											{ stops, days: days.filter((x) => x !== day) },
											true,
										)
									}
								>
									<F label="Título" error={err("title")} className="col-span-2">
										{(id, d) => (
											<Input
												id={id}
												aria-describedby={d}
												aria-invalid={!!err("title") || undefined}
												placeholder="Bodegas y almuerzo entre viñedos"
												value={day.title}
												onChange={(e) =>
													patchDay(day.id, { title: e.target.value })
												}
											/>
										)}
									</F>
									<F
										label="Descripción"
										error={err("text")}
										className="col-span-2"
									>
										{(id, d) => (
											<Textarea
												id={id}
												rows={3}
												className="min-h-20"
												aria-describedby={d}
												aria-invalid={!!err("text") || undefined}
												value={day.text}
												onChange={(e) =>
													patchDay(day.id, { text: e.target.value })
												}
											/>
										)}
									</F>
									<F
										label="Parada"
										error={err("stop")}
										className="max-sm:col-span-2"
									>
										{(id, d) => (
											<Select
												items={stopItems}
												value={day.stopId}
												onValueChange={(x) =>
													x && patchDay(day.id, { stopId: x as string })
												}
											>
												<SelectTrigger
													id={id}
													aria-describedby={d}
													aria-invalid={!!err("stop") || undefined}
													className="w-full"
												>
													<SelectValue />
												</SelectTrigger>
												<SelectContent>
													{stopItems.map((o) => (
														<SelectItem key={o.value} value={o.value}>
															{o.label}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										)}
									</F>
									<F
										label="Lugar que se muestra"
										error={err("place")}
										hint="Vacío: el nombre de la parada."
										className="max-sm:col-span-2"
									>
										{(id, d) => (
											<Input
												id={id}
												aria-describedby={d}
												aria-invalid={!!err("place") || undefined}
												placeholder={stopName}
												value={day.place}
												onChange={(e) =>
													patchDay(day.id, { place: e.target.value })
												}
											/>
										)}
									</F>
									<F
										label="Alojamiento"
										error={err("stay")}
										hint="Vacío si esa noche no duermen fuera."
										className="col-span-2"
									>
										{(id, d) => (
											<Input
												id={id}
												aria-describedby={d}
												aria-invalid={!!err("stay") || undefined}
												placeholder="Hotel de campo en Carmelo"
												value={day.stay}
												onChange={(e) =>
													patchDay(day.id, { stay: e.target.value })
												}
											/>
										)}
									</F>
								</Item>
							);
						})}
					</ol>
					<Button
						type="button"
						size="sm"
						variant="outline"
						className="w-fit"
						disabled={days.length >= 30}
						onClick={addDay}
					>
						<Plus data-icon="inline-start" />
						Agregar día
					</Button>
				</div>
			</Group>
		</div>
	);
}
