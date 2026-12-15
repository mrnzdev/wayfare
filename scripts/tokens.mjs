// Generates src/styles/tokens.css from the design system's tokens.json (the single source of truth).
// It emits three layers that the rest of the app builds on:
//   1. A Tailwind @theme: fonts, radii, type scale, control heights, shadows (→ utilities like
//      `font-display`, `rounded-md`, `text-h2`, `h-control-md`, `shadow-raised`).
//   2. The Wayfare palette as CSS variables, light by default, dark from the OS or data-theme.
//   3. shadcn/ui's semantic variables (--background, --primary, …) mapped onto that palette, so
//      every shadcn component wears the Wayfare look in both themes.
import { readFileSync, writeFileSync } from "node:fs";

const t = JSON.parse(readFileSync(new URL("../src/design/tokens.json", import.meta.url)));
const value = (tok, theme) => (typeof tok.value === "string" ? tok.value : (tok.value[theme] ?? tok.value.light));
const themed = [...t.color.tokens, ...t.shadow.tokens];
const vars = (theme, indent = "  ") => themed.map((k) => `${indent}--${k.name}: ${value(k, theme)};`).join("\n");
const fixed = () =>
	["spacing", "radius", "size"].flatMap((f) => t[f].tokens.map((k) => `  --${k.name}: ${k.value};`)).join("\n");

// Type scale → Tailwind font-size theme keys (text-display-xl, text-h2, text-label, …).
const styles = t.type.groups.flatMap((g) => g.styles.map((s) => ({ ...s, family: g.family })));
const typeTheme = styles
	.map((s) =>
		[
			`  --text-${s.name}: ${s.fontSize};`,
			`  --text-${s.name}--line-height: ${s.lineHeight};`,
			`  --text-${s.name}--font-weight: ${s.fontWeight};`,
			s.letterSpacing ? `  --text-${s.name}--letter-spacing: ${s.letterSpacing};` : null,
		]
			.filter(Boolean)
			.join("\n"),
	)
	.join("\n");
// Phone sizes from each style's usage note ("48px on phones.").
const phone = styles
	.map((s) => [s.name, /(\d+px) on phones/.exec(s.usage || "")?.[1]])
	.filter(([, px]) => px)
	.map(([name, px]) => `    --text-${name}: ${px};`)
	.join("\n");

const colorNames = t.color.tokens.map((k) => k.name);
const radius = Object.fromEntries(t.radius.tokens.map((k) => [k.name, k.value]));
const size = Object.fromEntries(t.size.tokens.map((k) => [k.name, k.value]));

const css = `/* Generated from src/design/tokens.json by scripts/tokens.mjs — do not edit by hand. */

/* Dark mode follows the OS unless <html data-theme> forces a theme; Tailwind's dark: variant matches both. */
@custom-variant dark {
  @media (prefers-color-scheme: dark) {
    &:where(:root:not([data-theme="light"]), :root:not([data-theme="light"]) *) {
      @slot;
    }
  }
  &:where([data-theme="dark"], [data-theme="dark"] *) {
    @slot;
  }
}

@theme {
  --font-display: ${t.type.families.display};
  --font-sans: ${t.type.families.sans};
  --font-mono: ${t.type.families.mono};
  --font-heading: var(--font-display);

  --radius-sm: ${radius["radius-sm"]};
  --radius-md: ${radius["radius-md"]};
  --radius-lg: ${radius["radius-lg"]};
  --radius-xl: ${radius["radius-lg"]};
  --radius-pill: ${radius["radius-pill"]};

${typeTheme}

  --spacing-control-sm: ${size["control-sm"]};
  --spacing-control-md: ${size["control-md"]};
  --spacing-control-lg: ${size["control-lg"]};
  --spacing-header: ${size["header-h"]};
  --spacing-aside: ${size["aside-w"]};
  --spacing-sidebar: ${size["sidebar-w"]};
  --container-page: ${size.container};

  --breakpoint-sm: 420px;
  --breakpoint-md: 720px;
  --breakpoint-lg: 1024px;

  /* Overridden per theme below; declared here so shadow-raised / shadow-lift exist. */
  --shadow-raised: ${value(t.shadow.tokens[0], "light")};
  --shadow-lift: ${value(t.shadow.tokens[1], "light")};

  /* Strong ease-out: moves at once, settles softly (UI entering, responding). */
  --ease-wf: cubic-bezier(0.23, 1, 0.32, 1);
  /* Sheets sliding in from an edge (iOS-like). */
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
}

@theme inline {
${colorNames.map((n) => `  --color-${n}: var(--${n});`).join("\n")}

  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
}

:root {
${fixed()}
  --font-display: ${t.type.families.display};
  --font-sans: ${t.type.families.sans};
  --font-mono: ${t.type.families.mono};

  /* shadcn/ui semantic tokens → Wayfare palette */
  --radius: var(--radius-md);
  --background: var(--paper);
  --foreground: var(--ink);
  --card: var(--paper-raised);
  --card-foreground: var(--ink);
  --popover: var(--paper-raised);
  --popover-foreground: var(--ink);
  --primary: var(--brand);
  --primary-foreground: var(--on-brand);
  --secondary: var(--ink);
  --secondary-foreground: var(--paper);
  --muted: var(--paper-sunk);
  --muted-foreground: var(--ink-muted);
  --accent: var(--paper-sunk);
  --accent-foreground: var(--ink);
  --destructive: var(--danger);
  --border: var(--line);
  --input: var(--ink-muted);
  --ring: var(--focus);
  --chart-1: var(--brand);
  --chart-2: var(--lagoon);
  --chart-3: var(--citron);
  --chart-4: var(--sky);
  --chart-5: var(--ink-muted);
  --sidebar: var(--paper-raised);
  --sidebar-foreground: var(--ink);
  --sidebar-primary: var(--brand);
  --sidebar-primary-foreground: var(--on-brand);
  --sidebar-accent: var(--paper-sunk);
  --sidebar-accent-foreground: var(--ink);
  --sidebar-border: var(--line);
  --sidebar-ring: var(--focus);
}
:root, [data-theme="light"] {
  color-scheme: light;
${vars("light")}
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
${vars("dark", "    ")}
  }
}
[data-theme="dark"] {
  color-scheme: dark;
${vars("dark")}
}
@media (max-width: 719.98px) {
  :root {
${phone}
  }
}
`;
writeFileSync(new URL("../src/styles/tokens.css", import.meta.url), css);
console.log("tokens.css written");
