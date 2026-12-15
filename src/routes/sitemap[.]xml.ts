import { createFileRoute } from "@tanstack/react-router";
import { sitemap } from "#/lib/agent-files";
import { loadTours } from "#/server/catalog";

export const Route = createFileRoute("/sitemap.xml")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const tours = await loadTours({ published: true, upcoming: true });
				const body = sitemap(
					new URL(request.url).origin,
					tours.map((r) => r.tour),
					new Date().toISOString().slice(0, 10),
				);
				return new Response(body, {
					headers: { "Content-Type": "application/xml; charset=utf-8" },
				});
			},
		},
	},
});
