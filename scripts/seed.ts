// Fills a D1 database with the sample catalog (after its migrations): `pnpm db:seed` for the local
// one, `pnpm db:seed:staging` for staging. Never production: it gets each agency's real tours
// through the admin, so there's no flag for it.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { AGENCY } from "../src/data/agency.ts";
import { SAMPLE } from "../src/data/sample.ts";

const q = (v: unknown) =>
	v === undefined || v === null ? "NULL" : `'${String(v).replaceAll("'", "''")}'`;

const sql = [
	`DELETE FROM payments WHERE agency_id = ${q(AGENCY.id)};`,
	`DELETE FROM bookings WHERE agency_id = ${q(AGENCY.id)};`,
	`DELETE FROM departures WHERE agency_id = ${q(AGENCY.id)};`,
	`DELETE FROM tours WHERE agency_id = ${q(AGENCY.id)};`,
	...SAMPLE.flatMap((t, position) => [
		`INSERT INTO tours (agency_id, id, data, content, position) VALUES (${[AGENCY.id, t.id, JSON.stringify(t.data), JSON.stringify(t.content), position].map(q).join(", ")});`,
		...t.departures.map(
			(d) =>
				// The sample's "few" dates sell exactly their spots left; the rest, the tour's group size.
				`INSERT INTO departures (agency_id, id, tour_id, date, end_date, price, status, capacity) VALUES (${[AGENCY.id, d.id, t.id, d.date, d.endDate, d.price, d.status === "few" ? "available" : d.status, d.spotsLeft ?? t.data.groupSize].map(q).join(", ")});`,
		),
	]),
].join("\n");

mkdirSync(".wrangler", { recursive: true });
writeFileSync(".wrangler/seed.sql", sql);
execFileSync(
	"pnpm",
	[
		"wrangler",
		"d1",
		"execute",
		"DB",
		// An explicit config: after a build, wrangler otherwise follows that build's environment.
		"--config",
		"wrangler.jsonc",
		...(process.argv.includes("--staging") ? ["--remote", "--env", "staging"] : ["--local"]),
		"--file",
		".wrangler/seed.sql",
	],
	{ stdio: "inherit" },
);
