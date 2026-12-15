import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageTitle } from "#/data/agency";
import ConfirmationPage, {
	type ConfirmationSearch,
} from "#/pages/ConfirmationPage";
import { getBooking } from "#/server/bookings";
import { syncPayment } from "#/server/payments";

export const Route = createFileRoute("/confirmacion")({
	// Only the booking's private id: names and emails never travel in the URL.
	validateSearch: (s: Record<string, unknown>): ConfirmationSearch => ({
		reserva: String(s.reserva ?? ""),
		// Mercado Pago adds it on the way back (with other fields this page doesn't trust or need).
		...(/^\d{1,20}$/.test(String(s.payment_id ?? ""))
			? { payment_id: String(s.payment_id) }
			: {}),
	}),
	loaderDeps: ({ search }) => search,
	loader: async ({ deps, cause }) => {
		// Back from Mercado Pago: read that payment from Mercado Pago and apply it now, so the page
		// shows the result without waiting for the webhook. Once: the page's rechecks ("stay") only
		// reload the booking, which the webhook updates.
		if (deps.payment_id && cause !== "stay")
			await syncPayment({
				data: { id: deps.reserva, paymentId: deps.payment_id },
			});
		const view = await getBooking({ data: deps.reserva });
		if (!view) throw redirect({ to: "/mis-viajes" });
		// Still being filled in: back to the form.
		if (view.booking.status === "held")
			throw redirect({ to: "/checkout", search: { reserva: deps.reserva } });
		return { view, returning: !!deps.payment_id };
	},
	head: () => ({
		meta: [
			{ title: pageTitle("Tu reserva") },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: function Confirmacion() {
		const { view, returning } = Route.useLoaderData();
		return <ConfirmationPage view={view} returning={returning} />;
	},
});
