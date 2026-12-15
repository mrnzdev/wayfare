import { createFileRoute } from "@tanstack/react-router";
import { AGENCY } from "#/data/agency";
import { llmsTxt } from "#/lib/agent-files";
import { loadTours } from "#/server/catalog";

export const Route = createFileRoute("/llms.txt")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const tours = await loadTours({ published: true, upcoming: true });
				const body = llmsTxt(
					AGENCY,
					new URL(request.url).origin,
					tours.map((r) => r.tour),
				);
				return new Response(body, {
					headers: { "Content-Type": "text/plain; charset=utf-8" },
				});
			},
		},
	},
});
