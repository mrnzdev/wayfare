// Verifying the token Cloudflare Access puts on every request to /admin (Cf-Access-Jwt-Assertion).
// Access already blocks the request at the edge; checking the token too means a misconfigured route,
// or a request that reaches the Worker another way, still can't open the admin.
// https://developers.cloudflare.com/cloudflare-one/identity/authorization-cookie/validating-json/

type Jwk = JsonWebKey & { kid?: string };
export type AccessIdentity = { email: string };

const b64url = (s: string) =>
	Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
		c.charCodeAt(0),
	);
const json = (s: string) => JSON.parse(new TextDecoder().decode(b64url(s)));

// The team's signing keys, fetched once per Worker instance (Access rotates them every few weeks;
// an unknown key id refetches).
let cached: { team: string; keys: Jwk[] } | null = null;
async function teamKeys(team: string, refresh: boolean) {
	if (!refresh && cached?.team === team) return cached.keys;
	const res = await fetch(`https://${team}/cdn-cgi/access/certs`);
	if (!res.ok) throw new Error(`Access certs: HTTP ${res.status}`);
	cached = { team, keys: ((await res.json()) as { keys: Jwk[] }).keys };
	return cached.keys;
}

/**
 * The signed-in identity if `token` is a valid Access token for this application (signature, issuer,
 * audience and expiry), otherwise null. `keys` and `now` are for tests.
 */
export async function verifyAccessJwt(
	token: string,
	opts: { team: string; aud: string; keys?: Jwk[]; now?: number },
): Promise<AccessIdentity | null> {
	const parts = token.split(".");
	if (parts.length !== 3) return null;
	try {
		const [h, p, s] = parts;
		const header = json(h) as { alg?: string; kid?: string };
		const claims = json(p) as {
			iss?: string;
			aud?: string | string[];
			exp?: number;
			nbf?: number;
			email?: string;
		};
		if (header.alg !== "RS256") return null;
		const find = (keys: Jwk[]) => keys.find((k) => k.kid === header.kid);
		const jwk = opts.keys
			? find(opts.keys)
			: (find(await teamKeys(opts.team, false)) ??
				find(await teamKeys(opts.team, true)));
		if (!jwk) return null;
		const key = await crypto.subtle.importKey(
			"jwk",
			jwk,
			{ name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
			false,
			["verify"],
		);
		const signed = await crypto.subtle.verify(
			"RSASSA-PKCS1-v1_5",
			key,
			b64url(s),
			new TextEncoder().encode(`${h}.${p}`),
		);
		const now = (opts.now ?? Date.now()) / 1000;
		const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
		const ok =
			signed &&
			claims.iss === `https://${opts.team}` &&
			auds.includes(opts.aud) &&
			typeof claims.exp === "number" &&
			claims.exp > now &&
			(claims.nbf === undefined || claims.nbf <= now + 60) &&
			typeof claims.email === "string";
		return ok ? { email: claims.email as string } : null;
	} catch {
		return null;
	}
}

/**
 * The Access token on a request: the header Access adds on the paths it protects (/admin), or the
 * CF_Authorization cookie it sets at login, which also reaches the admin's server functions
 * (/_serverFn/…, a path the public site uses too, so Access can't protect it). Either way it's verified.
 */
export function accessToken(req: Request) {
	const header = req.headers.get("cf-access-jwt-assertion");
	if (header) return header;
	const cookie = req.headers.get("cookie") ?? "";
	const m = cookie.match(/(?:^|;\s*)CF_Authorization=([^;]+)/);
	return m ? decodeURIComponent(m[1]) : "";
}

/**
 * A write must come from the admin's own pages: same-origin by the browser's Sec-Fetch-Site, or, from
 * browsers without it, by Origin. Blocks other sites from posting to the admin with the staff's cookie.
 */
export function isSameOrigin(req: Request) {
	const site = req.headers.get("sec-fetch-site");
	if (site) return site === "same-origin";
	const origin = req.headers.get("origin");
	return origin !== null && origin === new URL(req.url).origin;
}
