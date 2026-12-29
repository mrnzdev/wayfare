// Cloudflare Turnstile, the bot check on the public forms. Invisible unless Cloudflare wants the
// visitor to click; each submit takes a fresh token (they work once) and resets it afterwards.
import { useEffect, useImperativeHandle, useRef } from "react";

const SCRIPT =
	"https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
// Public. Unset (local dev): Cloudflare's test sitekey, which the server accepts only on localhost.
const SITEKEY =
	import.meta.env.VITE_TURNSTILE_SITEKEY || "1x00000000000000000000AA";
const FAILED = "No pudimos comprobar que no seas un robot. Probá de nuevo.";

type Api = {
	render(el: HTMLElement, o: Record<string, unknown>): string;
	reset(id: string): void;
	remove(id: string): void;
};
declare global {
	interface Window {
		turnstile?: Api;
	}
}

let loading: Promise<Api> | undefined;
function load() {
	loading ??= new Promise<Api>((resolve, reject) => {
		const s = document.createElement("script");
		s.src = SCRIPT;
		s.async = true;
		s.onload = () =>
			window.turnstile ? resolve(window.turnstile) : reject(new Error());
		s.onerror = () => {
			loading = undefined;
			reject(new Error());
		};
		document.head.append(s);
	});
	return loading;
}

export type TurnstileHandle = {
	/** The current token, waiting for it if the check is still running. */
	token(): Promise<string>;
	/** After a submit (the token is spent): start a new check. */
	reset(): void;
};

export function Turnstile(p: {
	action: string;
	ref?: React.Ref<TurnstileHandle>;
	className?: string;
}) {
	const box = useRef<HTMLDivElement>(null);
	const s = useRef({
		id: "",
		token: "",
		failed: false,
		waiting: [] as { ok(t: string): void; no(e: Error): void }[],
	}).current;
	const settle = (token: string) => {
		s.token = token;
		s.failed = !token;
		for (const w of s.waiting.splice(0))
			token ? w.ok(token) : w.no(new Error(FAILED));
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: s never changes and settle only touches s; render again only for another action
	useEffect(() => {
		let gone = false;
		load().then(
			(api) => {
				if (gone || !box.current) return;
				s.id = api.render(box.current, {
					sitekey: SITEKEY,
					action: p.action,
					appearance: "interaction-only",
					language: "es",
					"response-field": false,
					callback: settle,
					"expired-callback": () => {
						s.token = "";
					},
					"error-callback": () => settle(""),
				});
			},
			() => settle(""),
		);
		return () => {
			gone = true;
			if (s.id) window.turnstile?.remove(s.id);
			s.id = "";
		};
	}, [p.action]);

	useImperativeHandle(p.ref, () => ({
		token: () =>
			s.token
				? Promise.resolve(s.token)
				: new Promise<string>((ok, no) => {
						// A failed check retries on its own; this submit asks for the next result.
						if (s.failed && !s.id) return no(new Error(FAILED));
						s.waiting.push({ ok, no });
						setTimeout(() => no(new Error(FAILED)), 60_000);
					}),
		reset: () => {
			s.token = "";
			if (s.id) window.turnstile?.reset(s.id);
		},
	}));

	return <div ref={box} className={p.className} />;
}
