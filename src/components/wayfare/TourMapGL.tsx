import "maplibre-gl/dist/maplibre-gl.css";
import { MapPinned, Minus, Plus, Search, X } from "lucide-react";
import {
	Fragment,
	type ReactNode,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import MapGL, {
	AttributionControl,
	type MapRef,
	Marker,
	Popup,
} from "react-map-gl/maplibre";
import Supercluster, { type ClusterProperties } from "supercluster";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/ui/tooltip";
import { cn } from "#/lib/utils";
import {
	applyWayfareColors,
	MAP_LOCALE,
	MAX_BOUNDS,
	onThemeChange,
	prefersReducedMotion,
	UY_BOUNDS,
	useWayfareStyle,
} from "./map-style";
import type { TourMapProps } from "./TourMap";

type Pt = { id: string };
type View = { bounds: [number, number, number, number]; zoom: number };

// Price pins are the map's inverse (ink on the light map, paper on the dark one), like the route
// map's stops, so they stand out from the basemap in both themes. A paper ring keeps neighbours apart;
// brand marks the hovered (ring) and selected (fill) pin.
const pill =
	"relative inline-flex h-8 cursor-pointer items-center rounded-pill bg-foreground px-3 text-small font-semibold whitespace-nowrap text-background tabular-nums shadow-[0_0_0_1.5px_var(--paper-raised),var(--shadow-raised)] transition-[background-color,color,box-shadow,scale] duration-150 ease-wf before:absolute before:-inset-1 after:absolute after:-bottom-1 after:left-1/2 after:-ml-1 after:size-2 after:rotate-45 after:bg-inherit after:shadow-[1.5px_1.5px_0_var(--paper-raised)] hover:shadow-[0_0_0_2px_var(--brand),var(--shadow-lift)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const hovered = "shadow-[0_0_0_2px_var(--brand),var(--shadow-lift)]";

export default function TourMapGL(p: TourMapProps) {
	const map = useRef<MapRef>(null);
	const style = useWayfareStyle();
	const box = useRef<HTMLElement>(null);
	const [view, setView] = useState<View | null>(null);
	const [moved, setMoved] = useState(false);
	// The same-town list opened from a cluster (and that cluster, to return focus to).
	const [group, setGroup] = useState<{ ids: string[]; cid: number } | null>(
		null,
	);
	const dock = useRef<HTMLDivElement>(null);
	const [narrow, setNarrow] = useState(false);
	const items = p.items;
	const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
	const motion = (ms: number) => (prefersReducedMotion() ? 0 : ms);

	// Price pills are ~90px wide: group points closer than that at the current zoom. The selected
	// tour stays out of the clusters: it's always its own pin (and is never counted twice).
	const index = useMemo(() => {
		const sc = new Supercluster<Pt>({ radius: 56, maxZoom: 16 });
		sc.load(
			items
				.filter((i) => i.id !== p.selectedId)
				.map((i) => ({
					type: "Feature" as const,
					properties: { id: i.id },
					geometry: { type: "Point" as const, coordinates: [i.lng, i.lat] },
				})),
		);
		return sc;
	}, [items, p.selectedId]);
	const clusters = view
		? index.getClusters(view.bounds, Math.round(view.zoom))
		: [];

	function sync() {
		const m = map.current;
		if (!m) return;
		const b = m.getBounds();
		setView({
			bounds: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()],
			zoom: m.getZoom(),
		});
		setNarrow((box.current?.clientWidth || 800) < 480);
	}

	function fitItems() {
		const m = map.current;
		if (!m) return;
		if (!items.length) {
			m.fitBounds(UY_BOUNDS, { padding: 24, duration: motion(600) });
			return;
		}
		const lng = items.map((i) => i.lng);
		const lat = items.map((i) => i.lat);
		const pad = (box.current?.clientWidth || 800) < 560 ? 48 : 80;
		m.fitBounds(
			[
				[Math.min(...lng), Math.min(...lat)],
				[Math.max(...lng), Math.max(...lat)],
			],
			{
				padding: { top: pad + 24, bottom: pad, left: pad, right: pad },
				maxZoom: 10,
				duration: motion(600),
			},
		);
	}

	// Refit when the result set changes (filters), unless the user is searching a chosen area.
	const key = items.map((i) => i.id).join(",");
	// biome-ignore lint/correctness/useExhaustiveDependencies: refit only when the result ids change
	useEffect(() => {
		setGroup(null);
		if (!view || p.preserveView) return;
		fitItems();
		setMoved(false);
	}, [key]);

	// Bring the selected pin into view if it is off-screen or under the controls.
	// biome-ignore lint/correctness/useExhaustiveDependencies: pan only when the selection changes
	useEffect(() => {
		const m = map.current;
		const it = p.selectedId ? byId.get(p.selectedId) : null;
		if (!m || !it) return;
		const pt = m.project([it.lng, it.lat]);
		const c = m.getContainer();
		// Phones: the card docked at the bottom covers that part of the map, so the pin must sit above it.
		// Elsewhere, under the page's own bottom buttons there must be no pin, nor the lower half of its
		// card (about 120px) when the card opens beside it.
		const inset =
			parseFloat(getComputedStyle(box.current ?? c).paddingBottom) || 0;
		const bottom = dock.current
			? dock.current.offsetTop
			: c.clientHeight - inset - (inset ? 120 : 0);
		if (
			pt.x < 64 ||
			pt.x > c.clientWidth - 64 ||
			pt.y < 120 ||
			pt.y > bottom - 24
		)
			m.easeTo({
				center: [it.lng, it.lat],
				offset: [0, -(c.clientHeight - bottom) / 2],
				duration: motion(400),
			});
	}, [p.selectedId]);

	// Re-tint the basemap when the theme flips.
	useEffect(
		() =>
			onThemeChange(() => {
				const m = map.current?.getMap();
				if (m) applyWayfareColors(m);
			}),
		[],
	);

	const pin = (id: string) => {
		const it = byId.get(id);
		if (!it) return null;
		const sel = id === p.selectedId;
		const hov = id === p.hoveredId;
		return (
			<Marker
				key={id}
				longitude={it.lng}
				latitude={it.lat}
				anchor="bottom"
				offset={[0, -6]}
				style={{ zIndex: sel ? 3 : hov ? 2 : 1 }}
			>
				{/* Pins appear as clusters split: a quick fade, no movement (people zoom a lot). */}
				<span className="motion-enter flex [--enter-duration:120ms]">
					<button
						type="button"
						data-pin={id}
						className={cn(
							pill,
							hov && hovered,
							// Sold out reads as an outline: still findable, clearly not bookable.
							it.soldOut &&
								"bg-card text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--muted-foreground),var(--shadow-raised)]",
							sel &&
								"scale-108 bg-brand text-on-brand shadow-lift hover:shadow-lift",
							sel && it.soldOut && "bg-muted-foreground text-background",
						)}
						aria-label={`${it.title}, ${it.label}`}
						aria-pressed={sel}
						onClick={(e) => {
							e.stopPropagation();
							setGroup(null);
							p.onSelect?.(sel ? null : id);
						}}
						onMouseEnter={() => p.onHover?.(id)}
						onMouseLeave={() => p.onHover?.(null)}
					>
						{it.label}
					</button>
				</span>
			</Marker>
		);
	};

	const sel = p.selectedId ? byId.get(p.selectedId) : null;
	const groupItems =
		group && !sel ? group.ids.map((id) => byId.get(id)).filter((x) => !!x) : [];
	// Closing the card from the keyboard or its button hands focus back to the pin (or cluster)
	// it came from; a click on the map just closes it.
	const closeCard = (refocus: boolean) => {
		const target = p.selectedId
			? `[data-pin="${p.selectedId}"]`
			: group
				? `[data-cluster="${group.cid}"]`
				: null;
		p.onSelect?.(null);
		setGroup(null);
		if (refocus && target)
			requestAnimationFrame(() =>
				box.current?.querySelector<HTMLElement>(target)?.focus(),
			);
	};
	const close = (onClick: () => void) => (
		// Floats on the card's corner, so the card keeps its full width for content.
		<Button
			variant="outline"
			size="icon-sm"
			className="absolute -top-3 -right-3 z-20 border-line bg-card shadow-raised hover:bg-muted"
			aria-label="Cerrar"
			onClick={onClick}
		>
			<X />
		</Button>
	);
	const card = sel && p.renderPopup && (
		<section
			aria-label={sel.title}
			className="relative w-[372px] max-w-[calc(100vw-2rem)] rounded-lg shadow-lift"
		>
			{p.renderPopup(sel)}
			{close(() => closeCard(true))}
		</section>
	);
	const list = groupItems.length > 0 && p.renderPopup && (
		<section
			aria-label={`${groupItems.length} tours en esta zona`}
			className="relative w-[372px] max-w-[calc(100vw-2rem)] rounded-lg bg-card shadow-lift"
		>
			{/* Scrolls inside, so the corner close button is not clipped */}
			<div className="flex max-h-[min(420px,60dvh)] flex-col gap-2 overflow-auto p-3">
				<p className="type-label py-1 pr-6 pl-1 text-muted-foreground">
					{groupItems.length} tours en esta zona
				</p>
				{groupItems.map((it) => (
					<Fragment key={it.id}>{p.renderPopup?.(it)}</Fragment>
				))}
			</div>
			{close(() => closeCard(true))}
		</section>
	);
	const popupContent = card || list;
	const popupAt = sel || (groupItems.length ? groupItems[0] : null);

	const control = (label: string, onClick: () => void, icon: ReactNode) => (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						variant="ghost"
						size="icon"
						aria-label={label}
						onClick={onClick}
					/>
				}
			>
				{icon}
			</TooltipTrigger>
			<TooltipContent side="left">{label}</TooltipContent>
		</Tooltip>
	);

	return (
		<section
			ref={box}
			aria-label={p.label || "Mapa de tours"}
			className={cn(
				// pb: the page's bottom buttons (--map-bottom), read back as pixels when panning to a pin.
				"relative isolate size-full min-h-90 overflow-hidden rounded-lg pb-(--map-bottom) bg-muted shadow-[inset_0_0_0_1px_var(--line)]",
				p.className,
			)}
			onKeyDown={(e) => {
				if (e.key === "Escape" && (p.selectedId || group)) closeCard(true);
			}}
		>
			{style ? (
				<MapGL
					ref={map}
					mapStyle={style}
					initialViewState={{
						bounds: p.initialArea
							? [
									p.initialArea.w,
									p.initialArea.s,
									p.initialArea.e,
									p.initialArea.n,
								]
							: UY_BOUNDS,
						fitBoundsOptions: { padding: p.initialArea ? 0 : 24 },
					}}
					maxBounds={MAX_BOUNDS}
					minZoom={5}
					maxZoom={16}
					dragRotate={false}
					pitchWithRotate={false}
					touchPitch={false}
					attributionControl={false}
					locale={MAP_LOCALE}
					style={{ position: "absolute", inset: 0 }}
					onLoad={(e) => {
						e.target.touchZoomRotate.disableRotation();
						sync();
						if (!p.preserveView) fitItems();
						// Phones: the credit starts folded to its (i) button, as MapLibre folds it after a drag,
						// so the full line doesn't sit across the top of the map.
						e.target.once("idle", () => {
							if (e.target.getContainer().offsetWidth < 480)
								e.target
									.getContainer()
									.querySelector(".maplibregl-compact-show")
									?.classList.remove("maplibregl-compact-show");
						});
					}}
					onMove={sync}
					onMoveEnd={(e) => {
						sync();
						// Only a pan or zoom by the person offers "Buscar en esta zona" (not our own fits).
						if (e.originalEvent) setMoved(true);
					}}
					onClick={(e) => {
						// Clicks on pins reach MapLibre too (they sit inside its container): only empty map closes.
						const t = e.originalEvent.target as HTMLElement | null;
						if (t?.closest(".maplibregl-marker, .maplibregl-popup")) return;
						closeCard(false);
					}}
				>
					{/* One keyed list with the selected pin in it, so selecting never remounts a pin: its
					    change animates and keyboard focus stays on it. */}
					{[
						...clusters.map((c) => {
							const [lng, lat] = c.geometry.coordinates;
							const props = c.properties as ClusterProperties | Pt;
							if (!("cluster" in props)) return pin(props.id);
							const n = props.point_count;
							const cid = props.cluster_id;
							const leaves = () =>
								index
									.getLeaves(cid, Number.POSITIVE_INFINITY)
									.map((l) => (l.properties as Pt).id);
							// Hovering a list card whose tour is inside this cluster lights the cluster up.
							const hot = !!p.hoveredId && leaves().includes(p.hoveredId);
							return (
								<Marker
									key={`c${cid}`}
									longitude={lng}
									latitude={lat}
									anchor="center"
									style={{ zIndex: hot ? 2 : 1 }}
								>
									<span className="motion-enter flex [--enter-duration:120ms]">
										<button
											type="button"
											data-cluster={cid}
											className={cn(
												"grid size-control-sm cursor-pointer place-items-center rounded-full bg-foreground text-small font-bold text-background shadow-[0_0_0_4px_color-mix(in_oklab,var(--paper-raised)_55%,transparent),var(--shadow-raised)] transition-[scale,box-shadow] duration-150 ease-wf hover:scale-108 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
												hot &&
													"scale-108 shadow-[0_0_0_2px_var(--brand),var(--shadow-lift)]",
											)}
											aria-label={`${n} tours en esta zona`}
											onClick={(e) => {
												e.stopPropagation();
												const z = index.getClusterExpansionZoom(cid);
												// Same town: zooming in would never split them, so list them instead.
												if (z > 14) {
													p.onSelect?.(null);
													setGroup({ ids: leaves(), cid });
													return;
												}
												map.current?.easeTo({
													center: [lng, lat],
													zoom: z,
													duration: motion(500),
												});
											}}
										>
											{n}
										</button>
									</span>
								</Marker>
							);
						}),
						sel ? pin(sel.id) : null,
					]}
					{popupContent && popupAt && !narrow ? (
						<Popup
							longitude={popupAt.lng}
							latitude={popupAt.lat}
							offset={sel ? 48 : 28}
							closeButton={false}
							closeOnClick={false}
							maxWidth="none"
							className="wf-map-popup"
							onClose={() => {
								p.onSelect?.(null);
								setGroup(null);
							}}
						>
							{/* Keyed: each card grows in from its pin, also when switching pins. */}
							<div
								key={popupAt.id}
								className="wf-map-card motion-enter [--enter-duration:200ms] [--enter-scale:0.96]"
							>
								{popupContent}
							</div>
						</Popup>
					) : null}
					{/* Phones: top left, clear of the docked card and the buttons along the bottom. */}
					<AttributionControl
						key={narrow ? "top" : "bottom"}
						compact
						position={narrow ? "top-left" : "bottom-right"}
					/>
				</MapGL>
			) : (
				<Skeleton className="absolute inset-0 rounded-none" />
			)}

			{/* Phones: the card docks at the bottom of the map instead of floating over a pin. */}
			{/* --map-bottom: room the page keeps for its own buttons along the bottom of the map. */}
			{popupContent && narrow ? (
				<div
					ref={dock}
					key={popupAt?.id}
					className="motion-enter absolute inset-x-3 bottom-[calc(var(--map-bottom,0px)+--spacing(3))] z-6 [--enter-duration:200ms] [--enter-y:8px] *:w-full *:max-w-none"
				>
					{popupContent}
				</div>
			) : null}

			{/* Separate round buttons in a pill (not ButtonGroup, which joins and squares them) */}
			<fieldset
				aria-label="Controles del mapa"
				className="absolute top-[max(--spacing(4),env(safe-area-inset-top))] right-4 z-5 m-0 flex min-w-0 flex-col rounded-pill border-0 bg-card p-1 shadow-[inset_0_0_0_1px_var(--line),var(--shadow-raised)]"
			>
				{control(
					"Acercar",
					() => map.current?.zoomIn({ duration: motion(250) }),
					<Plus className="size-5" />,
				)}
				{control(
					"Alejar",
					() => map.current?.zoomOut({ duration: motion(250) }),
					<Minus className="size-5" />,
				)}
				{control(
					"Ver todos los tours",
					() => {
						fitItems();
						setMoved(false);
					},
					<MapPinned />,
				)}
			</fieldset>
			{moved && p.onAreaSearch ? (
				// A full-width row to centre it: the button's own translate would clash with its entrance.
				<div className="motion-enter pointer-events-none absolute inset-x-0 top-[max(--spacing(4),env(safe-area-inset-top))] z-5 flex justify-center [--enter-duration:150ms] [--enter-y:-4px]">
					<Button
						size="sm"
						variant="secondary"
						className="pointer-events-auto shadow-lift"
						onClick={() => {
							const b = map.current?.getBounds();
							if (!b) return;
							p.onAreaSearch?.({
								w: b.getWest(),
								e: b.getEast(),
								s: b.getSouth(),
								n: b.getNorth(),
							});
							setMoved(false);
						}}
					>
						<Search data-icon="inline-start" />
						Buscar en esta zona
					</Button>
				</div>
			) : null}
			{!items.length ? (
				<div
					role="status"
					className="absolute top-1/2 left-1/2 z-5 max-w-80 -translate-1/2 rounded-md bg-card px-6 py-4 text-center text-small shadow-lift"
				>
					{p.empty || "No hay tours para mostrar en el mapa."}
				</div>
			) : null}
		</section>
	);
}
