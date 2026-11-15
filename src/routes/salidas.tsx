import { createFileRoute } from "@tanstack/react-router";
import { SkeletonGroup, TourCardSkeleton } from "#/components/wayfare";
import { pageTitle } from "#/data/agency";
import { validateSalidasSearch } from "#/lib/search";
import SearchPage from "#/pages/SearchPage";

export const Route = createFileRoute("/salidas")({
	validateSearch: validateSalidasSearch,
	head: () => ({
		meta: [
			{ title: pageTitle("Salidas") },
			{
				name: "description",
				content:
					"Todas las salidas en grupos chicos por Uruguay: playa, bodegas, naturaleza, ciudad y estancias.",
			},
		],
	}),
	// Shown only if loading results takes over a second (once a backend exists); filtering itself is instant.
	pendingComponent: () => (
		<SkeletonGroup
			className="container-page mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
			label="Cargando salidas…"
		>
			{Array.from({ length: 6 }, (_, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: identical placeholders
				<TourCardSkeleton key={i} />
			))}
		</SkeletonGroup>
	),
	component: function Salidas() {
		return <SearchPage search={Route.useSearch()} />;
	},
});
