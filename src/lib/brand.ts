// Per-agency colors and fonts. An agency gives a brand color (and, optionally, a highlight color and
// fonts); this derives the palette tokens the components already use, for both themes, and keeps
// text readable whatever color was picked. Pure functions: the root route turns the result into a
// <style> in the page head, so the first paint is already in the agency's colors.

export type BrandTheme = {
	/** Main color (#rrggbb): primary buttons, "Últimos lugares", the logo mark, the route line. */
	brand: string;
	/** Highlight (#rrggbb) behind the home headline and on "Nueva ruta" badges. */
	highlight?: string;
	/** Display and body font families, and the stylesheet that loads them (https). */
	fonts?: { display: string; body: string; href: string };
};

type Tokens = Record<string, string>;

// What brand colors sit on, per theme: paper and paper-raised in tokens.json (brand.test.ts checks
// they still match).
export const GROUNDS = {
	light: ["#f4f0e8", "#fffdf8"],
	dark: ["#121110", "#1c1a18"],
};
// Text that can sit on a brand fill: ink or light paper.
const INK = "#16130f";
const LIGHT = "#fffdf8";
// WCAG: 4.5:1 for text, 3:1 for shapes against the page.
const TEXT = 4.5;
const SHAPE = 3;

const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (hex: string) =>
	[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const toHex = (c: number[]) =>
	`#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** Blend `a` toward `b` by `t` (0–1). */
export function mix(a: string, b: string, t: number) {
	const [x, y] = [rgb(a), rgb(b)];
	return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

function luminance(hex: string) {
	const [r, g, b] = rgb(hex).map((v) => {
		const s = v / 255;
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1–21. */
export function contrast(a: string, b: string) {
	const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
	return (x + 0.05) / (y + 0.05);
}

/** `color` moved toward black or white, in small steps, until it has `min` contrast on every ground. */
function reach(color: string, grounds: string[], min: number, toward: string) {
	for (let t = 0; t <= 1.0001; t += 0.02) {
		const c = mix(color, toward, t);
		if (grounds.every((g) => contrast(c, g) >= min)) return c;
	}
	return toward;
}

/** Ink or light text, whichever reads better on `fill`. */
const textOn = (fill: string) =>
	contrast(fill, INK) >= contrast(fill, LIGHT) ? INK : LIGHT;

/**
 * A fill and the text on it. Light theme keeps the agency's exact color unless its button text
 * would be unreadable; dark theme also lifts it until it stands out from the dark page.
 */
function fill(color: string, theme: "light" | "dark") {
	let c =
		theme === "dark" ? reach(color, GROUNDS.dark, SHAPE, "#ffffff") : color;
	const on = textOn(c);
	if (contrast(c, on) < TEXT)
		c = reach(c, [on], TEXT, on === INK ? "#ffffff" : "#000000");
	return { fill: c, on: textOn(c) };
}

/** The palette tokens an agency's colors replace, per theme. */
export function brandTokens(t: BrandTheme) {
	const out = { light: {} as Tokens, dark: {} as Tokens };
	for (const theme of ["light", "dark"] as const) {
		const b = fill(t.brand, theme);
		const away = theme === "light" ? "#000000" : "#ffffff";
		out[theme] = {
			brand: b.fill,
			"brand-press": mix(b.fill, away, 0.12),
			"on-brand": b.on,
			// Brand-colored text ("Quedan 3 lugares") on the page.
			"brand-text": reach(t.brand, GROUNDS[theme], TEXT, away),
		};
		if (t.highlight) {
			const h = fill(t.highlight, "light");
			out[theme].citron = h.fill;
			out[theme]["on-citron"] = h.on;
		}
	}
	return out;
}

// Font names go into CSS: keep letters, digits, spaces and hyphens only.
const family = (name: string) => name.replace(/[^\p{L}\p{N} -]/gu, "").trim();

/** The font stylesheet to load, or `fallback` when the agency has none (or it isn't https). */
export function fontsHref(t: BrandTheme | undefined, fallback: string) {
	const href = t?.fonts?.href;
	return href?.startsWith("https://") ? href : fallback;
}

/**
 * CSS overriding the palette (and fonts) with the agency's. Empty when the agency has no theme or its
 * brand color isn't #rrggbb: the site then keeps the design system's palette. Selectors mirror
 * tokens.css with `html` added, so they win regardless of stylesheet order.
 */
export function brandCss(t?: BrandTheme) {
	if (!t || !HEX.test(t.brand)) return "";
	const theme = {
		...t,
		highlight: t.highlight && HEX.test(t.highlight) ? t.highlight : undefined,
	};
	const { light, dark } = brandTokens(theme);
	const decl = (o: Tokens) =>
		Object.entries(o)
			.map(([k, v]) => `--${k}:${v};`)
			.join("");
	const fonts =
		t.fonts && family(t.fonts.display) && family(t.fonts.body)
			? `--font-display:"${family(t.fonts.display)}",system-ui,sans-serif;--font-sans:"${family(t.fonts.body)}",system-ui,sans-serif;`
			: "";
	return [
		`html:root,html[data-theme="light"]{${fonts}${decl(light)}}`,
		`@media (prefers-color-scheme:dark){html:root:not([data-theme="light"]){${decl(dark)}}}`,
		`html[data-theme="dark"]{${decl(dark)}}`,
	].join("");
}
