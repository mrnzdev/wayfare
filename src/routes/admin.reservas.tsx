import { createFileRoute } from "@tanstack/react-router";
import AdminBookingsPage from "#/pages/admin/AdminBookingsPage";
import { adminBookings } from "#/server/admin";

export const Route = createFileRoute("/admin/reservas")({
	loader: () => adminBookings(),
	component: function Bookings() {
		return <AdminBookingsPage bookings={Route.useLoaderData()} />;
	},
});
