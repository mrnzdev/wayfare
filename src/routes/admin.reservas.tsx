import { createFileRoute } from "@tanstack/react-router";
import AdminBookingsPage from "#/pages/admin/AdminBookingsPage";
import { adminBookings, adminWaitlist } from "#/server/admin";

export const Route = createFileRoute("/admin/reservas")({
	loader: async () => {
		const [bookings, waitlist] = await Promise.all([
			adminBookings(),
			adminWaitlist(),
		]);
		return { bookings, waitlist };
	},
	component: function Bookings() {
		return <AdminBookingsPage {...Route.useLoaderData()} />;
	},
});
