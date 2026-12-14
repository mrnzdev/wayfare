// Run with: pnpm test.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AGENCY } from "../data/agency.ts";
import {
	agencyJsonLd,
	homeMarkdown,
	llmsTxt,
	notFoundMarkdown,
	prefersMarkdown,
	sitemap,
	tourJsonLd,
	tourMarkdown,
	toursJsonLd,
} from "./agent-files.ts";

const O = "https://tours.example";
const TOURS = [
	{
		id: "colonia",
		title: "Colonia & Carmelo",
		place: "Colonia",
		region: "Colonia",
	},
];

test("sitemap lists public pages and tours, escaped, with lastmod", () => {
	const x = sitemap(O, TOURS, "2027-01-05");
	assert.match(x, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
	assert.match(x, /xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9"/);
	assert.match(
		x,
		/<loc>https:\/\/tours.example\/tours\/colonia<\/loc><lastmod>2027-01-05<\/lastmod>/,
	);
	assert.match(x, /<loc>https:\/\/tours.example\/<\/loc>/);
	assert.doesNotMatch(x, /admin|checkout/);
	for (const p of ["/nosotros", "/contacto", "/privacidad"])
		assert.ok(x.includes(`<loc>${O}${p}</loc>`), p);
});

test("llms.txt: H1, summary, when-to-use and tour links", () => {
	const t = llmsTxt(AGENCY, O, TOURS);
	assert.match(t, /^# Wayfare\n\n> /);
	assert.match(t, /## When to use this site/);
	assert.match(
		t,
		/\[Colonia & Carmelo\]\(https:\/\/tours.example\/tours\/colonia\)/,
	);
});

test("JSON-LD is an Organization with contact and address", () => {
	const j = agencyJsonLd(AGENCY, O);
	assert.equal(j["@type"], "TravelAgency");
	assert.equal(j.url, `${O}/`);
	assert.ok(j.email || j.telephone);
	assert.equal(j.address?.["@type"], "PostalAddress");
});

test("Markdown only when asked for at least as much as HTML", () => {
	assert.equal(prefersMarkdown("text/markdown"), true);
	assert.equal(prefersMarkdown("text/markdown, text/html;q=0.9"), true);
	assert.equal(prefersMarkdown("text/html, text/markdown;q=0.5"), false);
	assert.equal(prefersMarkdown("text/markdown;q=0"), false);
	// What browsers send.
	assert.equal(
		prefersMarkdown("text/html,application/xhtml+xml,*/*;q=0.8"),
		false,
	);
	assert.equal(prefersMarkdown(null), false);
});

const MD_TOUR = {
	...TOURS[0],
	days: 3,
	groupSize: 14,
	price: 19600,
	departures: [
		{ date: "2027-01-08", endDate: "2027-01-10", price: 19600, spotsLeft: 9 },
		{ date: "2027-02-12", price: 22400, status: "soldout" },
	],
};

test("home Markdown: H1, tours with links, open dates only, contact", () => {
	const m = homeMarkdown(AGENCY, O, [MD_TOUR]);
	assert.match(m, /^# Wayfare: /);
	assert.match(
		m,
		/### \[Colonia & Carmelo\]\(https:\/\/tours.example\/tours\/colonia\)/,
	);
	assert.match(
		m,
		/- 2027-01-08 a 2027-01-10: \$ 19\.600 por persona, 9 lugares libres/,
	);
	assert.doesNotMatch(m, /2027-02-12/);
	assert.match(m, /## Contacto/);
	assert.match(m, /llms\.txt/);
	assert.match(m, /## Preguntas frecuentes\n\n### ¿Qué pasa si llueve\?\n\n\S/);
});

test("tour Markdown lists every date, sold-out ones marked", () => {
	const m = tourMarkdown(AGENCY, O, MD_TOUR, {
		intro: "Tres días por el oeste.",
		included: ["Traslados"],
		excluded: [],
		meeting: { title: "Tres Cruces", text: "Llegá antes." },
		childPrice: 14000,
	});
	assert.match(m, /^# Colonia & Carmelo/);
	assert.match(m, /menores \$ 14\.000/);
	assert.match(m, /- Traslados/);
	assert.doesNotMatch(m, /Qué no incluye/);
	assert.match(m, /2027-02-12: \$ 22\.400 por persona, agotada/);
	assert.match(m, /## Preguntas frecuentes\n\n### ¿Qué pasa si llueve\?\n\n\S/);
});

test("404 Markdown names the address and links somewhere useful", () => {
	const m = notFoundMarkdown(O, "/nada");
	assert.match(m, /^# Página no encontrada/);
	assert.match(m, /`\/nada`/);
	assert.match(m, /https:\/\/tours.example\/llms\.txt/);
	assert.ok(m.length > 20);
});

test("tour JSON-LD: Product with a peso Offer from open departures only", () => {
	const j = tourJsonLd(O, MD_TOUR, "Tres días.", "/photos/colonia/0.jpg");
	assert.equal(j["@type"], "Product");
	assert.equal(j.url, "https://tours.example/tours/colonia");
	assert.equal(j.image, "https://tours.example/photos/colonia/0.jpg");
	// The sold-out departure's higher price doesn't count.
	assert.deepEqual(j.offers, {
		"@type": "Offer",
		price: 19600,
		priceCurrency: "UYU",
		availability: "https://schema.org/InStock",
		url: "https://tours.example/tours/colonia",
	});
});

test("tour JSON-LD: AggregateOffer for a price range, SoldOut with no open dates", () => {
	const range = tourJsonLd(
		O,
		{
			...MD_TOUR,
			departures: [
				{ date: "2027-01-08", price: 19600 },
				{ date: "2027-03-05", price: 21000 },
			],
		},
		"x",
	);
	assert.deepEqual(range.offers, {
		"@type": "AggregateOffer",
		lowPrice: 19600,
		highPrice: 21000,
		offerCount: 2,
		priceCurrency: "UYU",
		availability: "https://schema.org/InStock",
		url: "https://tours.example/tours/colonia",
	});
	assert.equal("image" in range, false);
	const none = tourJsonLd(O, { ...MD_TOUR, departures: [] }, "x");
	assert.equal("price" in none.offers && none.offers.price, 19600);
	assert.equal(none.offers.availability, "https://schema.org/SoldOut");
});

test("home JSON-LD: ItemList of tour Products with their offers", () => {
	const j = toursJsonLd(O, [MD_TOUR]);
	assert.equal(j["@type"], "ItemList");
	const [li] = j.itemListElement;
	assert.equal(li.position, 1);
	assert.equal(li.item["@type"], "Product");
	assert.equal("@context" in li.item, false);
	assert.equal(
		li.item.description,
		"Colonia, Colonia. 3 días, grupos de hasta 14 personas.",
	);
	assert.equal(li.item.offers.priceCurrency, "UYU");
});
