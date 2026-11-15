import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageTitle } from "#/data/agency";
import ConfirmationPage, {
	type ConfirmationSearch,
} from "#/pages/ConfirmationPage";
import { getBooking } from "#/server/bookings";

export const Route = createFileRoute("/confirmacion")({
	// Only the booking's private id: names and emails never travel in the URL.
	validateSearch: (s: Record<string, unknown>): ConfirmationSearch => ({
		reserva: String(s.reserva ?? ""),
	}),
	loaderDeps: ({ search }) => search,
	loader: async ({ deps }) => {
		const view = await getBooking({ data: deps.reserva });
		if (!view) throw redirect({ to: "/mis-viajes" });
		// Still being filled in: back to the form.
		if (view.booking.status === "held")
			throw redirect({ to: "/checkout", search: { reserva: deps.reserva } });
		return view;
	},
	head: () => ({
		meta: [
			{ title: pageTitle("Reserva recibida") },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: function Confirmacion() {
		return <ConfirmationPage view={Route.useLoaderData()} />;
	},
});
