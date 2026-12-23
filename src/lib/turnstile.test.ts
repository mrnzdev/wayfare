import assert from "node:assert/strict";
import test from "node:test";
import { verified } from "./turnstile.ts";

const site = { action: "waitlist", hostname: "wayfare.orbe.studio" };

test("turnstile: passes only for this form on this site", () => {
	const ok = {
		success: true,
		action: "waitlist",
		hostname: "wayfare.orbe.studio",
	};
	assert.equal(verified(ok, site), true);
	assert.equal(verified({ ...ok, success: false }, site), false);
	assert.equal(verified({ ...ok, action: "checkout" }, site), false);
	assert.equal(verified({ ...ok, hostname: "evil.example" }, site), false);
	assert.equal(verified({}, site), false);
});

test("turnstile: test keys pass on localhost only", () => {
	const t = {
		success: true,
		hostname: "example.com",
		metadata: { result_with_testing_key: true },
	};
	assert.equal(
		verified(t, { action: "waitlist", hostname: "localhost" }),
		true,
	);
	assert.equal(verified(t, site), false);
});
