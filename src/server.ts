// The Worker's entry: TanStack Start's handler, plus Markdown for agents that ask for it
// (Accept: text/markdown). The home page and tour pages have a Markdown version built from the
// catalog; any address that doesn't exist answers 404 with a Markdown body that says where to go.
// Everything else is the same HTML as always. Responses that depend on Accept say so (Vary).
import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { AGENCY } from "#/data/agency";
import {
	homeMarkdown,
	notFoundMarkdown,
	prefersMarkdown,
	tourMarkdown,
} from "#/lib/agent-files";
import type { TourContent } from "#/lib/catalog";
import { loadTours } from "#/server/catalog";
import { sendReminders } from "#/server/reminders";

const markdown = (body: string, status = 200) =>
	new Response(body, {
		status,
		headers: {
			"Content-Type": "text/markdown; charset=utf-8",
			Vary: "Accept",
			// Staging copies stay out of search engines, like their HTML pages (meta robots).
			...(import.meta.env.VITE_STAGING ? { "X-Robots-Tag": "noindex" } : {}),
		},
	});

/** The Markdown version of a page, or null when it has none (HTML then answers). */
async function markdownFor(url: URL) {
	if (url.pathname === "/") {
		const rows = await loadTours({ published: true, upcoming: true });
		return markdown(
			homeMarkdown(
				AGENCY,
				url.origin,
				rows.map((r) => r.tour),
			),
		);
	}
	const slug = url.pathname.match(/^\/tours\/([a-z0-9-]+)\/?$/)?.[1];
	if (slug) {
		const [r] = await loadTours({ published: true, upcoming: true, id: slug });
		if (!r) return markdown(notFoundMarkdown(url.origin, url.pathname), 404);
		const c = JSON.parse(r.row.content) as TourContent;
		return markdown(tourMarkdown(AGENCY, url.origin, r.tour, c));
	}
	return null;
}

// The addresses agents look for in English, sent to the agency's pages.
const ALIASES: Record<string, string> = {
	"/about": "/nosotros",
	"/contact": "/contacto",
	"/privacy": "/privacidad",
};

const site = createServerEntry({
	async fetch(request, opts) {
		const url = new URL(request.url);
		const alias = ALIASES[url.pathname.replace(/\/$/, "")];
		if (alias) return Response.redirect(new URL(alias, url.origin), 301);
		const get = request.method === "GET" || request.method === "HEAD";
		const wantsMd = get && prefersMarkdown(request.headers.get("Accept"));
		if (wantsMd) {
			const md = await markdownFor(url);
			if (md) return md;
		}
		// Start only renders for HTML requests (anything else gets a 406), so pages without a
		// Markdown version are rendered as HTML: to find out whether they exist, and to answer with
		// the HTML rather than nothing.
		let forward = request;
		if (wantsMd) {
			const headers = new Headers(request.headers);
			headers.set("Accept", "text/html");
			forward = new Request(request, { headers });
		}
		const res = await handler.fetch(forward, opts);
		if (!get || !res.headers.get("Content-Type")?.startsWith("text/html"))
			return res;
		if (wantsMd && res.status === 404)
			return markdown(notFoundMarkdown(url.origin, url.pathname), 404);
		// Pages negotiate on Accept, so caches must keep the versions apart.
		const out = new Response(res.body, res);
		out.headers.append("Vary", "Accept");
		return out;
	},
});

export default {
	...site,
	// The Cron Trigger in wrangler.jsonc, once a day: trip and coupon reminders.
	scheduled(
		_controller: unknown,
		_env: unknown,
		ctx: { waitUntil(p: Promise<unknown>): void },
	) {
		ctx.waitUntil(
			sendReminders().then(
				(n) =>
					console.log(
						`[reminders] ${n.trips} trips, ${n.coupons} coupons due; waitlist told: ${n.waitlist}`,
					),
				(e) => console.error(`[reminders] failed: ${(e as Error).message}`),
			),
		);
	},
};
