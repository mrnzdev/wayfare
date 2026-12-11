// The Worker's bindings (wrangler.jsonc) and the slice of the D1 API this app uses.

declare module "cloudflare:workers" {
	export const env: {
		DB: D1Database;
		/** "yourteam.cloudflareaccess.com": Cloudflare Access protecting /admin. */
		ACCESS_TEAM_DOMAIN: string;
		/** The Access application's audience (AUD) tag. */
		ACCESS_AUD: string;
		/** The agency's Mercado Pago access token (secret: `wrangler secret put MP_ACCESS_TOKEN`). */
		MP_ACCESS_TOKEN?: string;
		/** Mercado Pago's webhook signing secret (secret: `wrangler secret put MP_WEBHOOK_SECRET`). */
		MP_WEBHOOK_SECRET?: string;
	};
}

interface D1Database {
	prepare(query: string): D1PreparedStatement;
	batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}
interface D1PreparedStatement {
	bind(...values: unknown[]): D1PreparedStatement;
	all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
	first<T = Record<string, unknown>>(): Promise<T | null>;
	run(): Promise<D1Result>;
}
interface D1Result<T = unknown> {
	results: T[];
	meta: { changes: number };
}
