import { createFileRoute, redirect } from "@tanstack/react-router";
import { getTourDetail } from "#/data/tours";
import CheckoutPage, { type CheckoutSearch } from "#/pages/CheckoutPage";

const count = (v: unknown, min: number, fallback: number) =>
	Number.isInteger(Number(v)) && Number(v) >= min ? Number(v) : fallback;

export const Route = createFileRoute("/checkout")({
	validateSearch: (s: Record<string, unknown>): CheckoutSearch => ({
		tour: String(s.tour ?? ""),
		salida: String(s.salida ?? ""),
		adultos: count(s.adultos, 1, 2),
		menores: count(s.menores, 0, 0),
	}),
	loaderDeps: ({ search }) => ({ tour: search.tour }),
	loader: ({ deps }) => {
		// Without a tour there is nothing to check out: send people to choose one.
		const detail = getTourDetail(deps.tour);
		if (!detail) throw redirect({ to: "/salidas" });
		return detail;
	},
	head: () => ({
		meta: [
			{ title: "Completá tus datos · Wayfare" },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: function Checkout() {
		return (
			<CheckoutPage detail={Route.useLoaderData()} search={Route.useSearch()} />
		);
	},
});
