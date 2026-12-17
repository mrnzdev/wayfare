// Run with: pnpm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDates } from "../components/wayfare/lib.ts";

test("formatDates: the month once within a month, both across months", () => {
	assert.equal(formatDates("2027-01-08", "2027-01-10"), "vie 8 – dom 10 ene");
	assert.equal(
		formatDates("2027-01-30", "2027-02-01"),
		"sáb 30 ene – lun 1 feb",
	);
	assert.equal(
		formatDates("2027-12-30", "2028-01-02"),
		"jue 30 dic – dom 2 ene",
	);
	assert.equal(formatDates("2027-01-08"), "vie 8 ene");
});
