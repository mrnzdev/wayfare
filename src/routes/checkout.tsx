import { createFileRoute, redirect } from "@tanstack/react-router";
import { hasRoom } from "#/components/wayfare";
import { pageTitle } from "#/data/agency";
import CheckoutPage, { type CheckoutSearch } from "#/pages/CheckoutPage";
import { getTourDetail } from "#/server/catalog";

const count = (v: unknown, min: number, fallback: number) =>
	Number.isInteger(Number(v)) && Number(v) >= min ? Number(v) : fallback;

export const Route = createFileRoute("/checkout")({
	validateSearch: (s: Record<string, unknown>): CheckoutSearch => ({
		tour: String(s.tour ?? ""),
		salida: String(s.salida ?? ""),
		adultos: count(s.adultos, 1, 2),
		menores: count(s.menores, 0, 0),
	}),
	loaderDeps: ({ search }) => search,
	loader: async ({ deps }) => {
		// Without a tour there is nothing to check out: send people to choose one.
		const detail = await getTourDetail({ data: deps.tour });
		if (!detail) throw redirect({ to: "/salidas" });
		// An unknown, sold-out or too-small date (old or edited link): back to the tour to pick
		// another, with the group kept. Dates without room for it show there as unavailable.
		// `aviso` tells the tour page why they are back, so the date doesn't just silently change.
		const people = deps.adultos + deps.menores;
		const departure = detail.departures.find((d) => d.id === deps.salida);
		const aviso =
			people > detail.tour.groupSize
				? "grupo"
				: !departure
					? "fecha"
					: !hasRoom(departure, people)
						? "lugar"
						: null;
		if (aviso)
			throw redirect({
				to: "/tours/$slug",
				params: { slug: detail.tour.id },
				search: { personas: people, salida: departure?.id, aviso },
				hash: "reservar",
			});
		return { detail, departure };
	},
	head: () => ({
		meta: [
			{ title: pageTitle("Completá tus datos") },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: function Checkout() {
		return (
			<CheckoutPage {...Route.useLoaderData()} search={Route.useSearch()} />
		);
	},
});
