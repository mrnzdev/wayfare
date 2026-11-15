import { createFileRoute, notFound } from "@tanstack/react-router";
import { pageTitle } from "#/data/agency";
import { getTourDetail } from "#/data/tours";
import TourPage, { AVISOS, type TourSearch } from "#/pages/TourPage";

export const Route = createFileRoute("/tours/$slug")({
	// Optional context from a search card: ?salida=colonia-2&personas=4
	validateSearch: (s: Record<string, unknown>): TourSearch => {
		const n = Number(s.personas);
		return {
			salida: typeof s.salida === "string" ? s.salida : undefined,
			personas: Number.isInteger(n) && n >= 1 ? n : undefined,
			aviso: AVISOS.find((a) => a === s.aviso),
		};
	},
	loader: ({ params }) => {
		const detail = getTourDetail(params.slug);
		if (!detail) throw notFound();
		return detail;
	},
	head: ({ loaderData }) => ({
		meta: loaderData
			? [
					{ title: pageTitle(loaderData.tour.title) },
					{ name: "description", content: loaderData.intro },
				]
			: [],
	}),
	component: function Tour() {
		return (
			<TourPage
				key={Route.useParams().slug}
				detail={Route.useLoaderData()}
				search={Route.useSearch()}
			/>
		);
	},
});
