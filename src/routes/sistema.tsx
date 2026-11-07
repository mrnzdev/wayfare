import { createFileRoute } from "@tanstack/react-router";
import SystemPage from "#/pages/SystemPage";

export const Route = createFileRoute("/sistema")({
	head: () => ({
		meta: [
			{ title: "Sistema de diseño · Wayfare" },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: SystemPage,
});
