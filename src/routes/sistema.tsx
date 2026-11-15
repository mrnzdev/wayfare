import { createFileRoute } from "@tanstack/react-router";
import { pageTitle } from "#/data/agency";
import SystemPage from "#/pages/SystemPage";

export const Route = createFileRoute("/sistema")({
	head: () => ({
		meta: [
			{ title: pageTitle("Sistema de diseño") },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: SystemPage,
});
