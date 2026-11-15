// Fills the local D1 database with the sample catalog: `pnpm db:seed` (after `pnpm db:migrate`).
// Local only: production gets each agency's real tours through the admin.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { AGENCY } from "../src/data/agency.ts";
import { SAMPLE } from "../src/data/sample.ts";

const q = (v: unknown) =>
	v === undefined || v === null ? "NULL" : `'${String(v).replaceAll("'", "''")}'`;

const sql = [
	`DELETE FROM departures WHERE agency_id = ${q(AGENCY.id)};`,
	`DELETE FROM tours WHERE agency_id = ${q(AGENCY.id)};`,
	...SAMPLE.flatMap((t, position) => [
		`INSERT INTO tours (agency_id, id, data, content, position) VALUES (${[AGENCY.id, t.id, JSON.stringify(t.data), JSON.stringify(t.content), position].map(q).join(", ")});`,
		...t.departures.map(
			(d) =>
				`INSERT INTO departures (agency_id, id, tour_id, date, end_date, price, status, spots_left) VALUES (${[AGENCY.id, d.id, t.id, d.date, d.endDate, d.price, d.status, d.spotsLeft].map(q).join(", ")});`,
		),
	]),
].join("\n");

mkdirSync(".wrangler", { recursive: true });
writeFileSync(".wrangler/seed.sql", sql);
execFileSync(
	"pnpm",
	["wrangler", "d1", "execute", "DB", "--local", "--file", ".wrangler/seed.sql"],
	{ stdio: "inherit" },
);
