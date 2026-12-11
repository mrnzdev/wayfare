import { createFileRoute } from "@tanstack/react-router";
import { pageTitle } from "#/data/agency";
import MyTripsPage from "#/pages/MyTripsPage";

export const Route = createFileRoute("/mis-viajes")({
	head: () => ({
		meta: [
			{ title: pageTitle("Mis viajes") },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: MyTripsPage,
});
