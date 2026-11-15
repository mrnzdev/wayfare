// Run with: pnpm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
	brandCss,
	brandTokens,
	contrast,
	fontsHref,
	GROUNDS,
} from "./brand.ts";

test("the grounds brand colors are checked against still match tokens.json", () => {
	const tokens = JSON.parse(
		readFileSync(new URL("../design/tokens.json", import.meta.url), "utf8"),
	);
	const value = (name: string) =>
		tokens.color.tokens.find((t: { name: string }) => t.name === name).value;
	for (const theme of ["light", "dark"] as const)
		assert.deepEqual(GROUNDS[theme], [
			value("paper")[theme],
			value("paper-raised")[theme],
		]);
});

// Very different brands: orange (Wayfare), pale yellow, navy, mid blue, near-white, near-black.
const BRANDS = [
	"#ff4f2b",
	"#ffe14d",
	"#1b2a4a",
	"#3a8fd0",
	"#f7f7f2",
	"#0a0a0a",
];

test("every derived color stays readable, whatever brand color an agency picks", () => {
	for (const brand of BRANDS) {
		const t = brandTokens({ brand, highlight: brand });
		for (const theme of ["light", "dark"] as const) {
			const k = t[theme];
			const at = `${brand} (${theme})`;
			assert.ok(contrast(k.brand, k["on-brand"]) >= 4.5, `button text ${at}`);
			assert.ok(
				contrast(k.citron, k["on-citron"]) >= 4.5,
				`highlight text ${at}`,
			);
			for (const ground of GROUNDS[theme])
				assert.ok(contrast(k["brand-text"], ground) >= 4.5, `brand text ${at}`);
			if (theme === "dark")
				for (const ground of GROUNDS.dark)
					assert.ok(contrast(k.brand, ground) >= 3, `fill on dark page ${at}`);
		}
	}
});

test("light theme keeps the agency's exact color when its text already reads", () => {
	assert.equal(brandTokens({ brand: "#ff4f2b" }).light.brand, "#ff4f2b");
	assert.equal(brandTokens({ brand: "#1b2a4a" }).light.brand, "#1b2a4a");
});

test("agency input can't break out of the CSS or load fonts over http", () => {
	assert.equal(brandCss({ brand: "red;}body{display:none" }), "");
	assert.equal(brandCss(undefined), "");
	const css = brandCss({
		brand: "#1b2a4a",
		highlight: "nope",
		fonts: { display: 'Evil"}</style>', body: "Inter", href: "http://x" },
	});
	assert.ok(!css.includes("</style>") && !css.includes('"}'));
	assert.ok(!css.includes("--citron"), "invalid highlight is ignored");
	assert.equal(
		fontsHref(
			{
				brand: "#000000",
				fonts: { display: "A", body: "B", href: "http://x" },
			},
			"default",
		),
		"default",
	);
});
