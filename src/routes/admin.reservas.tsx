import { createFileRoute } from "@tanstack/react-router";
import AdminBookingsPage, {
	VIEWS,
	type View,
} from "#/pages/admin/AdminBookingsPage";
import { adminBookings, adminWaitlist } from "#/server/admin";

export const Route = createFileRoute("/admin/reservas")({
	// Which list is open ("?ver=lapsed"), so alerts can link to it and going back keeps it.
	validateSearch: (s: Record<string, unknown>): { ver?: View } =>
		VIEWS.some((v) => v.value === s.ver) ? { ver: s.ver as View } : {},
	loader: async () => {
		const [bookings, waitlist] = await Promise.all([
			adminBookings(),
			adminWaitlist(),
		]);
		return { bookings, waitlist };
	},
	component: function Bookings() {
		return (
			<AdminBookingsPage
				{...Route.useLoaderData()}
				ver={Route.useSearch().ver}
			/>
		);
	},
});
