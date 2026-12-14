import "maplibre-gl/dist/maplibre-gl.css";
import { Maximize2, Minus, Plus, Search, X } from "lucide-react";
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
	const [group, setGroup] = useState<string[] | null>(null);
	const [narrow, setNarrow] = useState(false);
	const items = p.items;
	const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
	const motion = (ms: number) => (prefersReducedMotion() ? 0 : ms);

	// Price pills are ~90px wide: group points closer than that at the current zoom.
	const index = useMemo(() => {
		const sc = new Supercluster<Pt>({ radius: 56, maxZoom: 16 });
		sc.load(
			items.map((i) => ({
				type: "Feature" as const,
				properties: { id: i.id },
				geometry: { type: "Point" as const, coordinates: [i.lng, i.lat] },
			})),
		);
		return sc;
	}, [items]);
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
		if (
			pt.x < 64 ||
			pt.x > c.clientWidth - 64 ||
			pt.y < 120 ||
			pt.y > c.clientHeight - 64
		)
			m.easeTo({ center: [it.lng, it.lat], duration: motion(400) });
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
				<button
					type="button"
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
			</Marker>
		);
	};

	const sel = p.selectedId ? byId.get(p.selectedId) : null;
	const groupItems =
		group && !sel ? group.map((id) => byId.get(id)).filter((x) => !!x) : [];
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
			{close(() => p.onSelect?.(null))}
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
			{close(() => setGroup(null))}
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
				"relative isolate size-full min-h-90 overflow-hidden rounded-lg bg-muted shadow-[inset_0_0_0_1px_var(--line)]",
				p.className,
			)}
			onKeyDown={(e) => {
				if (e.key === "Escape" && (p.selectedId || group)) {
					p.onSelect?.(null);
					setGroup(null);
				}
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
						p.onSelect?.(null);
						setGroup(null);
					}}
				>
					{clusters.map((c) => {
						const [lng, lat] = c.geometry.coordinates;
						const props = c.properties as ClusterProperties | Pt;
						if (!("cluster" in props))
							return props.id === p.selectedId ? null : pin(props.id);
						const n = props.point_count;
						const cid = props.cluster_id;
						return (
							<Marker
								key={`c${cid}`}
								longitude={lng}
								latitude={lat}
								anchor="center"
								style={{ zIndex: 1 }}
							>
								<button
									type="button"
									className="grid size-control-sm cursor-pointer place-items-center rounded-full bg-foreground text-small font-bold text-background shadow-[0_0_0_4px_rgb(255_255_255/0.55),var(--shadow-raised)] transition-[scale] duration-150 ease-wf hover:scale-108 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
									aria-label={`${n} tours en esta zona`}
									onClick={(e) => {
										e.stopPropagation();
										const z = index.getClusterExpansionZoom(cid);
										// Same town: zooming in would never split them, so list them instead.
										if (z > 14) {
											p.onSelect?.(null);
											setGroup(
												index
													.getLeaves(cid, Number.POSITIVE_INFINITY)
													.map((l) => (l.properties as Pt).id),
											);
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
							</Marker>
						);
					})}
					{sel ? pin(sel.id) : null}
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
							{popupContent}
						</Popup>
					) : null}
					<AttributionControl compact position="bottom-right" />
				</MapGL>
			) : (
				<Skeleton className="absolute inset-0 rounded-none" />
			)}

			{/* Phones: the card docks at the bottom of the map instead of floating over a pin. */}
			{popupContent && narrow ? (
				<div className="absolute inset-x-3 bottom-3 z-6 *:w-full *:max-w-none">
					{popupContent}
				</div>
			) : null}

			{/* Separate round buttons in a pill (not ButtonGroup, which joins and squares them) */}
			<fieldset
				aria-label="Controles del mapa"
				className="absolute top-4 right-4 z-5 m-0 flex min-w-0 flex-col rounded-pill border-0 bg-card p-1 shadow-[inset_0_0_0_1px_var(--line),var(--shadow-raised)]"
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
					<Maximize2 />,
				)}
			</fieldset>
			{moved && p.onAreaSearch ? (
				<Button
					size="sm"
					variant="secondary"
					className="absolute top-4 left-1/2 z-5 -translate-x-1/2 shadow-lift"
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
