import { ClientOnly } from "@tanstack/react-router";
import { lazy, type ReactNode, Suspense } from "react";
import { Skeleton } from "#/components/ui/skeleton";
import { cn } from "#/lib/utils";

export type TourMapItem = {
	id: string;
	lat: number;
	lng: number;
	title: string;
	label: string;
	soldOut?: boolean;
};
export type Bounds = { w: number; e: number; s: number; n: number };

export type TourMapProps = {
	items: TourMapItem[];
	selectedId?: string | null;
	onSelect?: (id: string | null) => void;
	hoveredId?: string | null;
	onHover?: (id: string | null) => void;
	renderPopup?: (item: TourMapItem) => ReactNode;
	onAreaSearch?: (b: Bounds) => void;
	preserveView?: boolean;
	/** Open on this area (a shared link with "Buscar en esta zona" applied) instead of all of Uruguay. */
	initialArea?: Bounds | null;
	empty?: ReactNode;
	label?: string;
	className?: string;
};

// MapLibre needs the browser and weighs ~1 MB, so the map loads on the client in its own chunk.
const TourMapGL = lazy(() => import("./TourMapGL"));

function MapPlaceholder(p: { className?: string }) {
	return (
		<div
			role="status"
			className={cn(
				"relative size-full min-h-90 overflow-hidden rounded-lg shadow-[inset_0_0_0_1px_var(--line)]",
				p.className,
			)}
		>
			<Skeleton className="absolute inset-0 rounded-none" />
			<span className="sr-only">Cargando mapa…</span>
		</div>
	);
}

/** Map of tours with price pins, clusters, a card popup and "search this area". */
export function TourMap(p: TourMapProps) {
	const fallback = <MapPlaceholder className={p.className} />;
	return (
		<ClientOnly fallback={fallback}>
			<Suspense fallback={fallback}>
				<TourMapGL {...p} />
			</Suspense>
		</ClientOnly>
	);
}
