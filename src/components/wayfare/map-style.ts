import {
	getVersion,
	type Map as MapLibreMap,
	type StyleSpecification,
	setWorkerUrl,
} from "maplibre-gl";
import { useEffect, useState } from "react";
import { STOP_BOUNDS } from "#/lib/catalog";

// MapLibre's worker is copied to public/ by scripts/maplibre-worker.mjs and served untouched:
// Vite would otherwise transform it and inject client code that crashes inside a worker.
setWorkerUrl(`/maplibre/maplibre-gl-worker-${getVersion()}.mjs`);

// Basemap: OpenFreeMap's "Positron" vector style (free, no API key, OpenStreetMap data),
// recoloured with the Wayfare tokens so the map reads as part of the site in both themes.
// ponytail: tiles come from tiles.openfreemap.org; to own them, host a Uruguay PMTiles extract on R2
// and point the "openmaptiles" source at it — the recolour below keeps working.
export const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";

// Uruguay with a little of its neighbours, for the initial view and the pan limit.
export const UY_BOUNDS: [[number, number], [number, number]] = [
	[-58.6, -35.1],
	[-53.0, -30.0],
];
export const MAX_BOUNDS: [number, number, number, number] = [...STOP_BOUNDS];

type Paint = [layer: string, property: string, token: string, opacity?: number];

// Positron layer → Wayfare token. Anything not listed keeps Positron's neutral greys.
const PAINT: Paint[] = [
	["background", "background-color", "paper"],
	["park", "fill-color", "lagoon-soft"],
	["landcover_wood", "fill-color", "lagoon-soft"],
	["water", "fill-color", "sky"],
	["waterway", "line-color", "sky"],
	["landuse_residential", "fill-color", "paper-sunk"],
	["building", "fill-color", "paper-sunk"],
	["building", "fill-outline-color", "line"],
	["aeroway-area", "fill-color", "paper-sunk"],
	["road_area_pier", "fill-color", "paper"],
	["road_pier", "line-color", "paper"],
	["highway_path", "line-color", "paper-raised"],
	["highway_minor", "line-color", "paper-raised"],
	["highway_major_casing", "line-color", "line"],
	["highway_major_inner", "line-color", "paper-raised"],
	["highway_major_subtle", "line-color", "line"],
	["highway_motorway_casing", "line-color", "line"],
	["highway_motorway_inner", "line-color", "paper-raised"],
	["highway_motorway_subtle", "line-color", "line"],
	["highway_motorway_bridge_casing", "line-color", "line"],
	["highway_motorway_bridge_inner", "line-color", "paper-raised"],
	["tunnel_motorway_casing", "line-color", "line"],
	["tunnel_motorway_inner", "line-color", "paper-raised"],
	["railway", "line-color", "line"],
	["railway_transit", "line-color", "line"],
	["railway_service", "line-color", "line"],
	["boundary_2", "line-color", "ink-muted"],
	["boundary_3", "line-color", "line-strong", 0.35],
	["boundary_disputed", "line-color", "ink-muted"],
	["water_name_point_label", "text-color", "on-sky"],
	["water_name_line_label", "text-color", "on-sky"],
	["water_name_point_label", "text-halo-color", "sky"],
	["water_name_line_label", "text-halo-color", "sky"],
	["waterway_line_label", "text-color", "on-sky"],
	["waterway_line_label", "text-halo-color", "sky"],
	["highway-name-path", "text-color", "ink-muted"],
	["highway-name-minor", "text-color", "ink-muted"],
	["highway-name-major", "text-color", "ink-muted"],
	["highway-name-path", "text-halo-color", "paper"],
	["highway-name-minor", "text-halo-color", "paper"],
	["highway-name-major", "text-halo-color", "paper"],
	...[
		"airport",
		"label_other",
		"label_village",
		"label_town",
		"label_state",
		"label_city",
		"label_city_capital",
		"label_country_3",
		"label_country_2",
		"label_country_1",
	].flatMap((id): Paint[] => [
		[
			id,
			"text-color",
			id === "label_other" || id === "airport" ? "ink-muted" : "ink",
		],
		[id, "text-halo-color", "paper"],
	]),
];

type PaintName = Parameters<MapLibreMap["setPaintProperty"]>[1];

export function token(name: string) {
	return getComputedStyle(document.documentElement)
		.getPropertyValue(`--${name}`)
		.trim();
}

// Positron's JSON, fetched once per page and shared by every map. Starts as soon as this module loads.
let positron: Promise<StyleSpecification> | null = null;
const loadPositron = () => {
	positron ??= fetch(MAP_STYLE).then(
		(r) => r.json() as Promise<StyleSpecification>,
	);
	return positron;
};
if (typeof window !== "undefined") loadPositron();

/**
 * The basemap style already painted with the current theme's tokens. Handing MapLibre a finished
 * style (instead of the URL and recolouring on load) means the first frame is in the right theme:
 * no flash of the light Positron map in dark mode.
 */
export async function wayfareStyle(): Promise<StyleSpecification> {
	const style = structuredClone(await loadPositron());
	for (const [layer, prop, name, opacity] of PAINT) {
		const l = style.layers.find((x) => x.id === layer);
		const v = token(name);
		if (!l || !v || !("paint" in l)) continue;
		const paint = (l.paint ?? {}) as Record<string, unknown>;
		paint[prop] = v;
		if (opacity != null) paint[prop.replace("color", "opacity")] = opacity;
		l.paint = paint as never;
	}
	return style;
}

/** The themed style for a map component, or null while it loads (render a placeholder meanwhile). */
export function useWayfareStyle() {
	const [style, setStyle] = useState<StyleSpecification | null>(null);
	useEffect(() => {
		let live = true;
		wayfareStyle().then(
			(s) => live && setStyle(s),
			// Offline or blocked: fall back to the URL; MapLibre shows its own error state.
			() => live && setStyle(MAP_STYLE as unknown as StyleSpecification),
		);
		return () => {
			live = false;
		};
	}, []);
	return style;
}

/** Repaint a loaded map with the current theme's tokens (used when the theme flips while open). */
export function applyWayfareColors(map: MapLibreMap) {
	for (const [layer, prop, name, opacity] of PAINT) {
		if (!map.getLayer(layer)) continue;
		const v = token(name);
		if (!v) continue;
		map.setPaintProperty(layer, prop as PaintName, v);
		if (opacity != null)
			map.setPaintProperty(
				layer,
				prop.replace("color", "opacity") as PaintName,
				opacity,
			);
	}
}

/** Calls back when the theme flips: OS setting or <html data-theme>. Returns an unsubscribe. */
export function onThemeChange(cb: () => void) {
	const mq = window.matchMedia("(prefers-color-scheme: dark)");
	mq.addEventListener("change", cb);
	const mo = new MutationObserver(cb);
	mo.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ["data-theme"],
	});
	return () => {
		mq.removeEventListener("change", cb);
		mo.disconnect();
	};
}

export const prefersReducedMotion = () =>
	window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Spanish labels for MapLibre's own UI (canvas name, attribution, gestures).
export const MAP_LOCALE = {
	"Map.Title": "Mapa. Flechas para moverte, + y − para acercar o alejar.",
	"AttributionControl.ToggleAttribution": "Mostrar u ocultar la atribución",
	"CooperativeGesturesHandler.WindowsHelpText":
		"Usá Ctrl + rueda para acercar el mapa",
	"CooperativeGesturesHandler.MacHelpText":
		"Usá ⌘ + rueda para acercar el mapa",
	"CooperativeGesturesHandler.MobileHelpText":
		"Usá dos dedos para mover el mapa",
};
