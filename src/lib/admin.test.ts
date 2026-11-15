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

// What the admin form sends for a tour (its content minus the review list, which isn't edited there).
const form = ({ id, data, content }: (typeof SAMPLE)[number]) => {
	const { reviews: _, ...editable } = content;
	return { slug: id, published: true, ...data, ...editable };
};

test("every sample tour passes the admin's checks", () => {
	for (const t of SAMPLE) {
		const r = checkTour(form(t));
		assert.ok(r.ok, `${t.id}: ${JSON.stringify(!r.ok && r.errors)}`);
	}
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

test("departures: valid dates, return after leaving, a count for «últimos lugares»", () => {
	const ok = checkDeparture({
		tourId: "colonia",
		date: "2027-01-08",
		endDate: "2027-01-10",
		price: 490,
		status: "few",
		spotsLeft: 3,
	});
	assert.ok(ok.ok);
	const bad = checkDeparture({
		tourId: "../x",
		date: "2027-02-30",
		endDate: "2026-01-01",
		price: 0,
		status: "maybe",
	});
	assert.ok(!bad.ok);
	assert.deepEqual(Object.keys(bad.errors).sort(), [
		"date",
		"endDate",
		"price",
		"status",
		"tourId",
	]);
	const few = checkDeparture({
		tourId: "colonia",
		date: "2027-01-08",
		price: 1,
		status: "few",
	});
	assert.ok(!few.ok && "spotsLeft" in few.errors);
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
