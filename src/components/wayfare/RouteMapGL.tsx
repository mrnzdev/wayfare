import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef } from "react";
import MapGL, {
	AttributionControl,
	Layer,
	type MapRef,
	Marker,
	Source,
} from "react-map-gl/maplibre";
import { Skeleton } from "#/components/ui/skeleton";
import { cn } from "#/lib/utils";
import {
	applyWayfareColors,
	MAP_LOCALE,
	MAX_BOUNDS,
	onThemeChange,
	prefersReducedMotion,
	token,
	UY_BOUNDS,
	useWayfareStyle,
} from "./map-style";
import type { RouteStop } from "./tour";

// Every stop has its name to the right of its pin: leave room on the right for the eastmost one,
// in proportion on narrow maps so the route doesn't shrink to the middle.
const fitPadding = (w: number) => ({
	top: 64,
	bottom: 64,
	left: Math.min(56, w * 0.1),
	right: Math.min(176, w * 0.35),
});

// Positron's place-name layers (their filters are expressions, so they can be extended).
const PLACE_LABELS = [
	"label_other",
	"label_village",
	"label_town",
	"label_city",
	"label_city_capital",
];

/** The tour's stops on a real map, joined by a dashed route, with the active stop highlighted. */
export default function RouteMapGL(p: {
	/** `number`: what its pin says, when it isn't its position in the list. */
	stops: (RouteStop & { number?: number })[];
	active: number;
	onStopSelect: (i: number) => void;
	/** Editing (the panel): a pin was dragged (`i`), or the map was clicked to place the active stop. */
	onPlace?: (pos: { lat: number; lng: number }, i?: number) => void;
	height: number;
}) {
	const map = useRef<MapRef>(null);
	const style = useWayfareStyle();
	const line = useMemo(
		() => ({
			type: "Feature" as const,
			properties: {},
			geometry: {
				type: "LineString" as const,
				coordinates: p.stops.map((s) => [s.lng, s.lat]),
			},
		}),
		[p.stops],
	);
	const bounds = useMemo((): [number, number, number, number] => {
		if (!p.stops.length) return [...UY_BOUNDS[0], ...UY_BOUNDS[1]];
		const lng = p.stops.map((s) => s.lng);
		const lat = p.stops.map((s) => s.lat);
		return [
			Math.min(...lng),
			Math.min(...lat),
			Math.max(...lng),
			Math.max(...lat),
		];
	}, [p.stops]);

	// Route line takes the brand color; re-read it (and re-tint the basemap) when the theme flips.
	const paint = () => {
		const m = map.current?.getMap();
		if (!m) return;
		applyWayfareColors(m);
		if (m.getLayer("route"))
			m.setPaintProperty("route", "line-color", token("brand"));
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: paint reads the map through a ref; subscribe once
	useEffect(() => onThemeChange(paint), []);

	// Bring the chosen stop into view if it is near the edge.
	useEffect(() => {
		const m = map.current;
		const s = p.stops[p.active];
		if (!m || !s) return;
		const pt = m.project([s.lng, s.lat]);
		const c = m.getContainer();
		if (
			pt.x < 48 ||
			pt.x > c.clientWidth - 48 ||
			pt.y < 48 ||
			pt.y > c.clientHeight - 48
		)
			m.easeTo({
				center: [s.lng, s.lat],
				duration: prefersReducedMotion() ? 0 : 400,
			});
	}, [p.active, p.stops]);

	if (!style)
		return <Skeleton className="rounded-none" style={{ height: p.height }} />;
	return (
		<MapGL
			ref={map}
			mapStyle={style}
			initialViewState={{
				bounds,
				fitBoundsOptions: { padding: fitPadding(736), maxZoom: 11 },
			}}
			maxBounds={MAX_BOUNDS}
			minZoom={5}
			maxZoom={15}
			dragRotate={false}
			pitchWithRotate={false}
			touchPitch={false}
			// Inside a long page: zoom needs Ctrl/⌘ + wheel or two fingers, so scrolling stays scrolling.
			cooperativeGestures
			attributionControl={false}
			locale={MAP_LOCALE}
			style={{ height: p.height }}
			cursor={p.onPlace ? "crosshair" : undefined}
			onClick={(e) => {
				// Clicks on a pin reach the map too: those select it.
				const on = e.originalEvent.target as Element;
				if (!on.closest(".maplibregl-marker")) p.onPlace?.(e.lngLat);
			}}
			onLoad={(e) => {
				const m = e.target;
				m.touchZoomRotate.disableRotation();
				// Refit for the real width: phones need smaller margins than the desktop column.
				m.fitBounds(bounds, {
					padding: fitPadding(m.getContainer().clientWidth),
					maxZoom: 11,
					duration: 0,
				});
				// Our pins carry the stop names: drop the base map's own label for those places,
				// or each name shows twice, half under its pin.
				const names = ["literal", p.stops.map((s) => s.name)];
				for (const id of PLACE_LABELS) {
					const f = m.getLayer(id) && m.getFilter(id);
					if (f)
						m.setFilter(id, [
							"all",
							f,
							["!", ["in", ["get", "name"], names]],
						] as never);
				}
			}}
		>
			<Source id="route-src" type="geojson" data={line}>
				<Layer
					id="route"
					type="line"
					layout={{ "line-cap": "round", "line-join": "round" }}
					paint={{
						"line-color": token("brand"),
						"line-width": 3,
						"line-dasharray": [0.1, 2.2],
					}}
				/>
			</Source>
			{p.stops.map((s, i) => {
				const on = i === p.active;
				return (
					<Marker
						// biome-ignore lint/suspicious/noArrayIndexKey: a stop is its place in the route; names can repeat while editing
						key={i}
						longitude={s.lng}
						latitude={s.lat}
						anchor="center"
						draggable={!!p.onPlace}
						onDragEnd={(e) => p.onPlace?.(e.lngLat, i)}
						style={{ zIndex: on ? 2 : 1 }}
					>
						<button
							type="button"
							// The stop chips below the map are the labelled keyboard path; markers repeat them for pointers.
							tabIndex={-1}
							aria-hidden
							onClick={() => p.onStopSelect(i)}
							// While editing, passing over a pin on the way to a click must not change which stop is placed.
							onMouseEnter={p.onPlace ? undefined : () => p.onStopSelect(i)}
							className="group/stop relative flex cursor-pointer items-center"
						>
							<span
								className={cn(
									// One size, scaled: the active stop grows without moving its neighbours' layout.
									"grid size-8 place-items-center rounded-full text-xs font-semibold shadow-[0_0_0_3px_var(--paper-raised),var(--shadow-raised)] transition-[scale,background-color] duration-200 ease-wf",
									on
										? "bg-brand text-on-brand"
										: "scale-75 bg-foreground text-background",
								)}
							>
								{s.number ?? i + 1}
							</span>
							{/* Always shown: the chip sits over the base map's own label for the place, so the two never clash. */}
							<span
								className={cn(
									// The hairline keeps the chip's edge visible on the dark map, where card and land are close.
									"absolute left-full ml-1.5 empty:hidden rounded-pill bg-card px-2.5 py-1 text-small whitespace-nowrap shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-foreground)_20%,transparent),var(--shadow-raised)]",
									on
										? "font-semibold text-foreground"
										: "text-muted-foreground group-hover/stop:text-foreground",
								)}
							>
								{s.name}
							</span>
						</button>
					</Marker>
				);
			})}
			<AttributionControl compact position="bottom-right" />
		</MapGL>
	);
}
