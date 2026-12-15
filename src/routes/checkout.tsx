import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageTitle } from "#/data/agency";
import CheckoutPage, { type CheckoutSearch } from "#/pages/CheckoutPage";
import { getBooking } from "#/server/bookings";

export const Route = createFileRoute("/checkout")({
	validateSearch: (s: Record<string, unknown>): CheckoutSearch => ({
		reserva: String(s.reserva ?? ""),
	}),
	loaderDeps: ({ search }) => search,
	loader: async ({ deps }) => {
		// Checkout fills in a held booking. Without one (an old or edited link) there's nothing to
		// fill in: back to choosing a tour. Already sent: its confirmation.
		const view = await getBooking({ data: deps.reserva });
		if (!view) throw redirect({ to: "/salidas" });
		if (view.booking.status !== "held")
			throw redirect({
				to: "/confirmacion",
				search: { reserva: deps.reserva },
			});
		return view;
	},
	head: () => ({
		meta: [
			{ title: pageTitle("Completá tus datos") },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: function Checkout() {
		return <CheckoutPage view={Route.useLoaderData()} />;
	},
});
