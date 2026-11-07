import { useSyncExternalStore } from "react";

// Theme preference: "system" follows the device; "light"/"dark" force a theme via <html data-theme>,
// which every token, shadcn component and the maps already respond to.
export type ThemePref = "system" | "light" | "dark";

const KEY = "wf-theme";
const EVENT = "wf-theme-change";
// Browser UI colors (address bar on phones) for each theme: paper from tokens.json.
export const THEME_COLOR = { light: "#f4f0e8", dark: "#121110" } as const;

/**
 * Inline in <head>, before anything paints: applies a saved theme so there is never a flash of the
 * wrong one. Kept tiny and dependency-free on purpose.
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches,m=document.querySelector('meta[name="theme-color"]');if(m)m.content=d?"${THEME_COLOR.dark}":"${THEME_COLOR.light}"}catch(e){}`;

function read(): ThemePref {
	try {
		const t = localStorage.getItem(KEY);
		return t === "light" || t === "dark" ? t : "system";
	} catch {
		return "system";
	}
}

function apply(pref: ThemePref) {
	const root = document.documentElement;
	// Switch everything at once: without this, each element's color transition plays separately.
	const freeze = document.createElement("style");
	freeze.textContent = "*,*::before,*::after{transition:none!important}";
	document.head.appendChild(freeze);
	if (pref === "system") delete root.dataset.theme;
	else root.dataset.theme = pref;
	const dark =
		pref === "system"
			? window.matchMedia("(prefers-color-scheme: dark)").matches
			: pref === "dark";
	const meta = document.querySelector<HTMLMetaElement>(
		'meta[name="theme-color"]',
	);
	if (meta) meta.content = dark ? THEME_COLOR.dark : THEME_COLOR.light;
	void getComputedStyle(root).color; // apply the new colors while transitions are off
	requestAnimationFrame(() => freeze.remove());
}

export function setTheme(pref: ThemePref) {
	try {
		if (pref === "system") localStorage.removeItem(KEY);
		else localStorage.setItem(KEY, pref);
	} catch {
		// Private mode or blocked storage: still switch for this visit.
	}
	apply(pref);
	window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
	// Another tab changed it: follow along.
	const onStorage = (e: StorageEvent) => {
		if (e.key !== KEY) return;
		apply(read());
		cb();
	};
	window.addEventListener(EVENT, cb);
	window.addEventListener("storage", onStorage);
	return () => {
		window.removeEventListener(EVENT, cb);
		window.removeEventListener("storage", onStorage);
	};
}

/** The visitor's theme preference and a setter. Renders "system" on the server. */
export function useTheme(): [ThemePref, (pref: ThemePref) => void] {
	const pref = useSyncExternalStore(subscribe, read, () => "system" as const);
	return [pref, setTheme];
}

export const THEME_OPTIONS: { value: ThemePref; label: string }[] = [
	{ value: "system", label: "Sistema" },
	{ value: "light", label: "Claro" },
	{ value: "dark", label: "Oscuro" },
];
