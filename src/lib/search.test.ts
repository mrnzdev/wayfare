// Run with: pnpm test   (Node's built-in runner; no framework needed)
import assert from "node:assert/strict";
import { test } from "node:test";
import {
	formatDate,
	formatMoney,
	formatRange,
	normalize,
} from "../components/wayfare/lib.ts";
import { departuresOf, TOURS } from "../data/tours.ts";
import {
	departureDays,
	facetCount,
	nextDeparture,
	results,
	toFilters,
	toSearch,
	validateSalidasSearch,
	whenCount,
} from "./search.ts";

const base = toFilters({});

test("default search: tours with space for 2, sold out excluded", () => {
	const r = results(base);
	assert.equal(r.length, 14);
	assert.ok(r.every((t) => !t.soldOut));
});

test("including sold out puts them last", () => {
	const r = results({ ...base, avail: false });
	assert.equal(r.length, 15);
	assert.ok(r[r.length - 1].soldOut);
});

test("search ignores accents and case", () => {
	assert.deepEqual(
		results({ ...base, q: "jose ignacio" }).map((t) => t.id),
		["punta", "garzon", "costaeste"],
	);
});

test("people filter respects spots left", () => {
	assert.ok(results({ ...base, who: 3 }).every((t) => t.spots >= 3));
	assert.ok(!results({ ...base, who: 3 }).some((t) => t.id === "punta"));
});

test("facet counts ignore their own filter but keep the others", () => {
	const f = { ...base, types: ["vino"], regions: ["Maldonado"] };
	assert.equal(results(f).length, 1);
	assert.equal(
		facetCount(f, "types", (t) => t.types.includes("playa")),
		2,
	);
});

test("sorting by price", () => {
	const prices = results({ ...base, sort: "price-asc" }).map((t) => t.price);
	assert.deepEqual(
		prices,
		[...prices].sort((a, b) => a - b),
	);
});

test("URL round-trip drops defaults and invalid values", () => {
	assert.deepEqual(toSearch(base), {});
	const s = validateSalidasSearch({
		tipo: "playa,vino",
		personas: "4",
		precio: 9999,
		orden: "nope",
		vista: "mapa",
		duracion: "4+",
	});
	assert.deepEqual(s, {
		tipo: "playa,vino",
		personas: 4,
		vista: "mapa",
		duracion: "4+",
	});
	assert.deepEqual(toSearch(toFilters(s)), s);
});

test("Uruguayan formats", () => {
	assert.equal(formatMoney(1450), "U$S 1.450");
	assert.equal(formatMoney(58000, "UYU"), "$ 58.000");
	assert.equal(formatDate("2027-01-15"), "vie 15 ene");
	assert.equal(normalize("José"), "jose");
	assert.equal(formatRange("2027-01-02", "2027-01-06"), "2 – 6 ene");
	assert.equal(formatRange("2027-01-28", "2027-02-03"), "28 ene – 3 feb");
	assert.equal(formatRange("2027-01-08", ""), "8 ene");
});

test("next departure skips dates without room for the group", () => {
	const colonia = TOURS.find((t) => t.id === "colonia");
	assert.ok(colonia);
	// 8 ene is guaranteed; 15 ene has 3 spots left; 12 feb is sold out.
	assert.equal(
		nextDeparture(colonia, { month: "", who: 2 })?.date,
		"2027-01-08",
	);
	assert.equal(
		nextDeparture(colonia, { month: "2027-02", who: 2 })?.status,
		"soldout",
	);
});

test("month filter uses real departures", () => {
	const r = results({ ...base, month: "2027-02" });
	assert.ok(r.length > 0);
	assert.ok(
		r.every((t) => departuresOf(t).some((d) => d.date.startsWith("2027-02"))),
	);
});

test("date sort puts the soonest departure first", () => {
	const r = results({ ...base, sort: "date" });
	const dates = r.map((t) => nextDeparture(t, base)?.date || "9999");
	assert.deepEqual(dates, [...dates].sort());
});

test("exact dates need the whole trip inside them", () => {
	// Colonia leaves 8 ene and is back 10 ene.
	const ids = (from: string, to: string) =>
		results({ ...base, from, to }).map((t) => t.id);
	assert.ok(ids("2027-01-08", "2027-01-10").includes("colonia"));
	assert.ok(!ids("2027-01-08", "2027-01-09").includes("colonia"));
	assert.equal(
		whenCount(base, { from: "2027-01-08", to: "2027-01-10" }),
		results({ ...base, from: "2027-01-08", to: "2027-01-10" }).length,
	);
	assert.ok(departureDays(base).includes("2027-01-08"));
	// 15 ene has 3 spots: not a day to offer a group of 4.
	assert.ok(
		!departureDays({ ...base, q: "colonia", who: 4 }).includes("2027-01-15"),
	);
});

test("URL dates: single day, bad dates, and exact dates beat the month", () => {
	assert.deepEqual(validateSalidasSearch({ desde: "2027-01-08" }), {
		desde: "2027-01-08",
		hasta: "2027-01-08",
	});
	assert.deepEqual(validateSalidasSearch({ desde: "2027-02-30" }), {});
	assert.deepEqual(
		validateSalidasSearch({
			mes: "2027-01",
			desde: "2027-01-08",
			hasta: "2027-01-02",
		}),
		{ desde: "2027-01-08", hasta: "2027-01-08" },
	);
	const s = { desde: "2027-01-02", hasta: "2027-01-06" };
	assert.deepEqual(toSearch(toFilters(s)), s);
});
