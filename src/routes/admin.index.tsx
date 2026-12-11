import { createFileRoute } from "@tanstack/react-router";
import AdminHomePage from "#/pages/admin/AdminHomePage";
import { adminDepartures, adminWaitlist } from "#/server/admin";

export const Route = createFileRoute("/admin/")({
	loader: async () => {
		const [departures, waitlist] = await Promise.all([
			adminDepartures(),
			adminWaitlist(),
		]);
		return { departures, waiting: waitlist.length };
	},
	component: function Home() {
		return <AdminHomePage {...Route.useLoaderData()} />;
	},
});
