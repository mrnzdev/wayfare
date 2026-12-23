// The bot check on the public forms, done before anything is saved or emailed.
import {
	isLocal,
	SITEVERIFY,
	type Siteverify,
	TEST_SECRET,
	verified,
} from "#/lib/turnstile";

const FAILED = "No pudimos comprobar que no seas un robot. Probá de nuevo.";

/** Throws unless `token` is a fresh Turnstile pass for `action` on this site. Fails closed. */
export async function requireHuman(token: unknown, action: string) {
	const { env } = await import("cloudflare:workers");
	const { getRequest } = await import("@tanstack/react-start/server");
	const request = getRequest();
	const hostname = new URL(request.url).hostname;
	// No secret set: only a local dev server falls back to Cloudflare's test secret.
	const secret = env.TURNSTILE_SECRET || (isLocal(hostname) ? TEST_SECRET : "");
	if (!secret || typeof token !== "string" || !token || token.length > 2048)
		throw new Error(FAILED);
	let result: Siteverify;
	try {
		const body = new URLSearchParams({ secret, response: token });
		const ip = request.headers.get("cf-connecting-ip");
		if (ip) body.set("remoteip", ip);
		const r = await fetch(SITEVERIFY, {
			method: "POST",
			body,
			signal: AbortSignal.timeout(10_000),
		});
		if (!r.ok) throw new Error(`siteverify ${r.status}`);
		result = await r.json();
	} catch (e) {
		console.error(`[turnstile] ${action}: ${(e as Error).message}`);
		throw new Error(FAILED);
	}
	if (!verified(result, { action, hostname })) throw new Error(FAILED);
}
