// Run with: pnpm test. The admin's guard (Access tokens, same-origin writes) and its input checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SAMPLE } from "../data/sample.ts";
import { accessToken, isSameOrigin, verifyAccessJwt } from "./access.ts";
import { checkDeparture, checkTour, weeklyDates } from "./tour-input.ts";

const TEAM = "agencia.cloudflareaccess.com";
const AUD = "aud-tag-123";
const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");

const pair = await crypto.subtle.generateKey(
	{
		name: "RSASSA-PKCS1-v1_5",
		modulusLength: 2048,
		publicExponent: new Uint8Array([1, 0, 1]),
		hash: "SHA-256",
	},
	true,
	["sign", "verify"],
);
const pub = {
	...(await crypto.subtle.exportKey("jwk", pair.publicKey)),
	kid: "k1",
};

async function token(
	claims: object,
	header: object = { alg: "RS256", kid: "k1" },
) {
	const body = `${enc(header)}.${enc(claims)}`;
	const sig = await crypto.subtle.sign(
		"RSASSA-PKCS1-v1_5",
		pair.privateKey,
		new TextEncoder().encode(body),
	);
	return `${body}.${Buffer.from(sig).toString("base64url")}`;
}
const now = Date.UTC(2026, 10, 15);
const good = {
	iss: `https://${TEAM}`,
	aud: [AUD],
	email: "ana@agencia.com",
	exp: now / 1000 + 3600,
};
const verify = (t: string) =>
	verifyAccessJwt(t, { team: TEAM, aud: AUD, keys: [pub], now });

test("a valid Access token gives the staff member's email", async () => {
	assert.deepEqual(await verify(await token(good)), {
		email: "ana@agencia.com",
	});
});

test("forged, expired or foreign Access tokens are refused", async () => {
	for (const claims of [
		{ ...good, aud: ["another-app"] },
		{ ...good, iss: "https://other.cloudflareaccess.com" },
		{ ...good, exp: now / 1000 - 1 },
		{ ...good, email: undefined },
	])
		assert.equal(await verify(await token(claims)), null);
	const [h, , s] = (await token(good)).split(".");
	const tampered = `${h}.${enc({ ...good, email: "intruso@x.com" })}.${s}`;
	assert.equal(await verify(tampered), null, "payload changed after signing");
	assert.equal(
		await verify(await token(good, { alg: "RS256", kid: "other" })),
		null,
	);
	assert.equal(await verify(`${enc({ alg: "none" })}.${enc(good)}.`), null);
	assert.equal(await verify("not-a-token"), null);
});

test("the Access token comes from its header or, on server-function calls, its cookie", () => {
	const req = (headers: Record<string, string>) =>
		new Request("https://agencia.com/_serverFn/x", { headers });
	assert.equal(
		accessToken(req({ "cf-access-jwt-assertion": "h.p.s" })),
		"h.p.s",
	);
	assert.equal(
		accessToken(req({ cookie: "a=1; CF_Authorization=c.p.s; b=2" })),
		"c.p.s",
	);
	assert.equal(accessToken(req({ cookie: "XCF_Authorization=nope" })), "");
	assert.equal(accessToken(req({})), "");
});

test("admin writes only from the site's own pages", () => {
	const req = (headers: Record<string, string>) =>
		new Request("https://agencia.com/_serverFn/x", { method: "POST", headers });
	assert.ok(isSameOrigin(req({ "sec-fetch-site": "same-origin" })));
	assert.ok(!isSameOrigin(req({ "sec-fetch-site": "cross-site" })));
	assert.ok(!isSameOrigin(req({ "sec-fetch-site": "same-site" })));
	assert.ok(isSameOrigin(req({ origin: "https://agencia.com" })));
	assert.ok(!isSameOrigin(req({ origin: "https://evil.com" })));
	assert.ok(!isSameOrigin(req({})), "no origin information: refused");
});

// What the admin form sends for a tour (its review list goes as "quotes": "reviews" is the total).
const form = ({ id, data, content }: (typeof SAMPLE)[number]) => {
	const { reviews: quotes, stops, ...editable } = content;
	return {
		slug: id,
		published: true,
		...data,
		...editable,
		quotes,
		stops: stops.map(({ lat, lng, ...s }) => ({
			...s,
			position: `${lat}, ${lng}`,
		})),
	};
};

test("every sample tour passes the admin's checks", () => {
	for (const t of SAMPLE) {
		const r = checkTour(form(t));
		assert.ok(r.ok, `${t.id}: ${JSON.stringify(!r.ok && r.errors)}`);
		// Saving without touching the route or the reviews leaves them as they were.
		assert.deepEqual(r.value.content.reviews, t.content.reviews);
		assert.deepEqual(r.value.content.stops, t.content.stops);
		assert.deepEqual(
			JSON.parse(JSON.stringify(r.value.content.itinerary)),
			JSON.parse(JSON.stringify(t.content.itinerary)),
		);
	}
});

test("the route: positions on the map, days at a stop that exists", () => {
	const base = form(SAMPLE[0]);
	const stop = { name: "Carmelo", day: "", position: "34.0° S 58.284° W" };
	const day = { stop: 0, place: "", title: "Bodegas", text: "", stay: "" };
	const ok = checkTour({ ...base, stops: [stop], itinerary: [day] });
	assert.ok(ok.ok);
	assert.deepEqual(ok.value.content.stops, [
		{ name: "Carmelo", lat: -34, lng: -58.284 },
	]);
	assert.deepEqual(ok.value.content.itinerary, [
		{ stop: 0, place: "Carmelo", title: "Bodegas", text: "" },
	]);

	const bad = checkTour({
		...base,
		stops: [stop, { name: "", position: "" }, { ...stop, position: "40, 3" }],
		itinerary: [
			{ ...day, stop: 7 },
			{ ...day, title: "" },
		],
	});
	assert.ok(!bad.ok);
	assert.deepEqual(Object.keys(bad.errors).sort(), [
		"itinerary.0.stop",
		"itinerary.1.title",
		"stops.1.name",
		"stops.1.position",
		"stops.2.position",
	]);

	// A new tour sends no stops: its own place becomes the only one.
	const fresh = checkTour({ ...base, stops: [], itinerary: [] });
	assert.ok(fresh.ok);
	assert.equal(fresh.value.content.stops.length, 1);
	assert.equal(fresh.value.content.stops[0].name, SAMPLE[0].data.place);
});

test("bad tour input is refused field by field", () => {
	const base = form(SAMPLE[0]);
	const r = checkTour({
		...base,
		slug: "Colonia Y Carmelo!",
		title: "",
		coords: "somewhere",
		days: 0,
		price: "mucho",
		types: ["playa", "spa"],
		tone: "neon",
		rating: "7",
		meeting: { title: "", text: "x", map: "Tres Cruces" },
		included: Array(21).fill("x"),
	});
	assert.ok(!r.ok);
	assert.deepEqual(Object.keys(r.errors).sort(), [
		"coords",
		"days",
		"included",
		"meeting.title",
		"price",
		"rating",
		"slug",
		"title",
		"tone",
		"types",
	]);
	assert.equal(checkTour(null).ok, false);
});

test("reviews: a real quote and name, and a total that covers those shown", () => {
	const base = form(SAMPLE[0]);
	const q = { quote: "Volvería mañana.", name: "Ana", rating: 4 };
	const ok = checkTour({ ...base, reviews: 1, quotes: [q] });
	assert.ok(ok.ok);
	assert.deepEqual(ok.value.content.reviews, [{ ...q, origin: "", date: "" }]);
	assert.ok(checkTour({ ...base, reviews: 0, quotes: [] }).ok);

	const bad = checkTour({
		...base,
		reviews: 1,
		quotes: [q, { quote: "Ok", name: "", rating: 6 }],
	});
	assert.ok(!bad.ok);
	assert.deepEqual(Object.keys(bad.errors).sort(), [
		"quotes.1.name",
		"quotes.1.quote",
		"quotes.1.rating",
		"reviews",
	]);
});

test("departures: valid dates, return after leaving, seats to sell", () => {
	const ok = checkDeparture({
		tourId: "colonia",
		date: "2027-01-08",
		endDate: "2027-01-10",
		price: 490,
		status: "guaranteed",
		capacity: 14,
	});
	assert.ok(ok.ok);
	const bad = checkDeparture({
		tourId: "../x",
		date: "2027-02-30",
		endDate: "2026-01-01",
		price: 0,
		status: "few",
		capacity: 0,
	});
	assert.ok(!bad.ok);
	assert.deepEqual(Object.keys(bad.errors).sort(), [
		"capacity",
		"date",
		"endDate",
		"price",
		"status",
		"tourId",
	]);
});

test("weekly departures: every 7 days, inclusive, capped at 60", () => {
	assert.deepEqual(weeklyDates("2027-01-08", "2027-01-29"), [
		"2027-01-08",
		"2027-01-15",
		"2027-01-22",
		"2027-01-29",
	]);
	assert.equal(weeklyDates("2027-01-01", "2030-01-01").length, 60);
	assert.deepEqual(weeklyDates("2027-02-01", "2027-01-01"), []);
});
