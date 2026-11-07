import { createFileRoute } from "@tanstack/react-router";
import MyTripsPage from "#/pages/MyTripsPage";

export const Route = createFileRoute("/mis-viajes")({
	// ?vacio=1 shows the empty state (until bookings come from the backend).
	validateSearch: (s: Record<string, unknown>): { vacio?: boolean } =>
		s.vacio === 1 || s.vacio === "1" || s.vacio === true ? { vacio: true } : {},
	head: () => ({
		meta: [
			{ title: "Mis viajes · Wayfare" },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: function MisViajes() {
		return <MyTripsPage empty={!!Route.useSearch().vacio} />;
	},
});
