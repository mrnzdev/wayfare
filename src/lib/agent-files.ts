// What the site publishes for search engines and AI agents: the sitemap, llms.txt and the
// agency's JSON-LD. Pure, so agent-files.test.ts checks them without a server.

import type { Agency } from "../data/agency.ts";

export type PublicTour = {
	id: string;
	title: string;
	place: string;
	region: string;
};

const xmlEsc = (s: string) =>
	s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** sitemaps.org 0.9: the public pages and every published tour. */
export function sitemap(origin: string, tours: PublicTour[], lastmod: string) {
	const paths = [
		"/",
		"/salidas",
		...tours.map((t) => `/tours/${t.id}`),
		"/nosotros",
		"/contacto",
		"/privacidad",
	];
	const urls = paths
		.map(
			(p) =>
				`  <url><loc>${xmlEsc(origin + p)}</loc><lastmod>${lastmod}</lastmod></url>`,
		)
		.join("\n");
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** llmstxt.org: H1, a blockquote summary, then sections of links. */
export function llmsTxt(agency: Agency, origin: string, tours: PublicTour[]) {
	const c = agency.contact;
	return `# ${agency.name}

> ${agency.description}

## When to use this site

- Someone wants a small-group tour in Uruguay (${[...new Set(tours.map((t) => t.region))].join(", ")}) with a local guide, and to see dates, prices and seats left.
- Someone wants to book: pick a tour and a departure on its page, then the traveller fills in their details and pays in Uruguayan pesos with Mercado Pago. An agent can find the tour and date, but the traveller completes the checkout and payment themselves.
- Someone has a booking code (WF-XXXX) and wants to see it: ${origin}/mis-viajes, with the code and the booking's email.
- Not for: flights, hotels on their own, or travel outside Uruguay.

## Tours

${tours.map((t) => `- [${t.title}](${origin}/tours/${t.id}): ${t.place}, ${t.region}`).join("\n")}

## Pages

- [Upcoming departures](${origin}/salidas): every open date, with price and seats left
- [About the agency](${origin}/nosotros)
- [Contact](${origin}/contacto)
- [Privacy](${origin}/privacidad)
- [Sitemap](${origin}/sitemap.xml)

## Contact

${[c.email && `- Email: ${c.email}`, c.phone && `- Phone: ${c.phone}`, c.whatsapp && `- WhatsApp: ${c.whatsapp}`, c.address && `- Office: ${c.address}`, c.hours && `- Hours: ${c.hours}`].filter(Boolean).join("\n")}
`;
}

/** schema.org TravelAgency (an Organization) with contact details and address. */
export function agencyJsonLd(agency: Agency, origin: string) {
	const c = agency.contact;
	return {
		"@context": "https://schema.org",
		"@type": "TravelAgency",
		name: agency.name,
		description: agency.description,
		url: `${origin}/`,
		logo: `${origin}/favicon.svg`,
		knowsAbout: ["tours en Uruguay", "tours en grupos chicos", agency.tagline],
		...(c.email ? { email: c.email } : {}),
		...(c.phone ? { telephone: c.phone } : {}),
		...(c.address
			? {
					address: {
						"@type": "PostalAddress",
						streetAddress: c.address,
						addressCountry: "UY",
					},
				}
			: {}),
		contactPoint: {
			"@type": "ContactPoint",
			contactType: "customer service",
			...(c.email ? { email: c.email } : {}),
			...(c.phone ? { telephone: c.phone } : {}),
			availableLanguage: ["es"],
		},
		areaServed: { "@type": "Country", name: "Uruguay" },
	};
}

/**
 * schema.org Product (a tour) whose offer is the per-person price in pesos: an Offer when every
 * open departure costs the same, an AggregateOffer with the range when they differ.
 */
function tourProduct(
	origin: string,
	t: MarkdownTour,
	description: string,
	image?: string,
) {
	const open = t.departures.filter((d) => d.status !== "soldout");
	const prices = open.length ? open.map((d) => d.price) : [t.price];
	const low = Math.min(...prices);
	const high = Math.max(...prices);
	const url = `${origin}/tours/${t.id}`;
	const common = {
		priceCurrency: "UYU",
		availability: open.length
			? "https://schema.org/InStock"
			: "https://schema.org/SoldOut",
		url,
	};
	return {
		"@type": "Product",
		name: t.title,
		description,
		url,
		...(image ? { image: origin + image } : {}),
		category: "Tour",
		offers:
			low === high
				? { "@type": "Offer", price: low, ...common }
				: {
						"@type": "AggregateOffer",
						lowPrice: low,
						highPrice: high,
						offerCount: open.length,
						...common,
					},
	};
}

export const tourJsonLd = (...a: Parameters<typeof tourProduct>) => ({
	"@context": "https://schema.org",
	...tourProduct(...a),
});

/** The home page's tours as a schema.org ItemList of Products, each with its peso offer. */
export function toursJsonLd(origin: string, tours: MarkdownTour[]) {
	return {
		"@context": "https://schema.org",
		"@type": "ItemList",
		name: "Tours",
		itemListElement: tours.map((t, i) => {
			const item = tourProduct(
				origin,
				t,
				`${t.place}, ${t.region}. ${days(t.days)}, grupos de hasta ${t.groupSize} personas.`,
			);
			return { "@type": "ListItem", position: i + 1, item };
		}),
	};
}

// ── Markdown for agents (Accept: text/markdown) ──────────────────────────────────────────────

/** Whether the Accept header asks for Markdown at least as much as for HTML. */
export function prefersMarkdown(accept: string | null) {
	const q = (type: string) => {
		for (const part of (accept ?? "").split(",")) {
			const [t, ...params] = part.trim().split(";");
			if (t.trim().toLowerCase() !== type) continue;
			const qp = params.find((p) => p.trim().startsWith("q="));
			const v = qp ? Number(qp.trim().slice(2)) : 1;
			return Number.isFinite(v) ? v : 0;
		}
		return 0;
	};
	const md = q("text/markdown");
	return md > 0 && md >= q("text/html");
}

/** What the Markdown pages need from a tour (the site's Tour fits). */
export type MarkdownTour = PublicTour & {
	days: number;
	groupSize: number;
	price: number;
	departures: {
		date: string;
		endDate?: string;
		price: number;
		status?: string;
		spotsLeft?: number;
	}[];
};

const money = (n: number) => `$ ${new Intl.NumberFormat("es-UY").format(n)}`;
const days = (n: number) => (n === 1 ? "1 día" : `${n} días`);
function departureLine(d: MarkdownTour["departures"][number]) {
	const when =
		d.endDate && d.endDate !== d.date ? `${d.date} a ${d.endDate}` : d.date;
	const seats =
		d.status === "soldout"
			? "agotada"
			: d.spotsLeft !== undefined
				? `${d.spotsLeft} lugares libres`
				: "lugares libres";
	return `- ${when}: ${money(d.price)} por persona, ${seats}${d.status === "guaranteed" ? ", salida garantizada" : ""}`;
}

function contactLines(agency: Agency) {
	const c = agency.contact;
	return [
		c.email && `- Email: ${c.email}`,
		c.phone && `- Teléfono: ${c.phone}`,
		c.whatsapp && `- WhatsApp: ${c.whatsapp}`,
		c.address && `- Oficina: ${c.address}`,
		c.hours && `- Horario: ${c.hours}`,
	]
		.filter(Boolean)
		.join("\n");
}

/** The home page as Markdown: who the agency is, its tours with their next dates, and contact. */
export function homeMarkdown(
	agency: Agency,
	origin: string,
	tours: MarkdownTour[],
) {
	const list = tours
		.map((t) => {
			const next = t.departures
				.filter((d) => d.status !== "soldout")
				.slice(0, 3);
			return `### [${t.title}](${origin}/tours/${t.id})

${t.place}, ${t.region}. ${days(t.days)}, grupos de hasta ${t.groupSize} personas, desde ${money(t.price)} por persona.

${next.length ? `Próximas salidas:\n\n${next.map(departureLine).join("\n")}` : "Sin fechas abiertas por ahora."}`;
		})
		.join("\n\n");
	return `# ${agency.name}: ${agency.tagline}

${agency.description}

Se reserva en el sitio: elegís el tour y la fecha, completás los datos de los viajeros y pagás en pesos con Mercado Pago.

## Tours

${list || "Todavía no hay tours publicados."}

## Preguntas frecuentes

${faqMarkdown(agency)}

## Contacto

${contactLines(agency)}

## Más

- [Todas las salidas](${origin}/salidas)
- [Guía para agentes (llms.txt)](${origin}/llms.txt)
- [Mapa del sitio](${origin}/sitemap.xml)
`;
}

/** A tour's page as Markdown: what it is, what's included, where it starts and its dates. */
export function tourMarkdown(
	agency: Agency,
	origin: string,
	t: MarkdownTour,
	c: {
		intro: string;
		included: string[];
		excluded: string[];
		meeting: { title: string; text: string };
		childPrice?: number;
	},
) {
	const open = t.departures.filter((d) => d.status !== "soldout");
	return `# ${t.title}

${t.place}, ${t.region}. ${days(t.days)}, grupos de hasta ${t.groupSize} personas. Desde ${money(t.price)} por persona${c.childPrice ? ` (menores ${money(c.childPrice)})` : ""}.

${c.intro}

## Qué incluye

${c.included.map((x) => `- ${x}`).join("\n") || "- (sin detallar)"}
${c.excluded.length ? `\n## Qué no incluye\n\n${c.excluded.map((x) => `- ${x}`).join("\n")}\n` : ""}
## Punto de encuentro

${c.meeting.title}. ${c.meeting.text}

## Salidas

${t.departures.length ? t.departures.map(departureLine).join("\n") : "Sin fechas abiertas por ahora."}

${open.length ? `Para reservar: ${origin}/tours/${t.id} (el viajero completa sus datos y paga con Mercado Pago).` : `Sin lugares por ahora: en ${origin}/tours/${t.id} se puede pedir aviso cuando abran fechas.`}

## Preguntas frecuentes

${faqMarkdown(agency)}

## Contacto

${contactLines(agency)}
`;
}

const faqMarkdown = (agency: Agency) =>
	agency.faq.map((q) => `### ${q.title}\n\n${q.content}`).join("\n\n");

/** The body of a 404 for agents: what happened and where to go instead. */
export function notFoundMarkdown(origin: string, path: string) {
	return `# Página no encontrada

No hay ninguna página en \`${path}\`. Puede que el tour ya no esté publicado o que la dirección tenga un error.

- [Inicio y tours](${origin}/)
- [Todas las salidas](${origin}/salidas)
- [Guía para agentes (llms.txt)](${origin}/llms.txt)
- [Mapa del sitio](${origin}/sitemap.xml)
`;
}
