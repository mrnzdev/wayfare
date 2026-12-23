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
		/** The site's address (https://…) for links in emails sent without a request (the reminders). Unset: AGENCY.domain. */
		SITE_ORIGIN?: string;
		/** Sender for booking emails, on a domain set up for sending. Unset: AGENCY.email.from. */
		EMAIL_FROM?: string;
		/** Where staff notes go (secret, to keep the address out of the repo). Unset: AGENCY.email.staff. */
		EMAIL_STAFF?: string;
		/** Turnstile secret for the public forms (secret: `wrangler secret put TURNSTILE_SECRET`). Unset: forms refused, except on localhost. */
		TURNSTILE_SECRET?: string;
		/** Cloudflare Email Sending (send_email binding). Simulated (logged, not sent) in local dev. */
		EMAIL?: SendEmail;
	};
	/** Keep the Worker running until `promise` settles, after the response has gone. */
	export function waitUntil(promise: Promise<unknown>): void;
}

/** The slice of the send_email binding this app uses (structured messages). */
interface SendEmail {
	send(message: {
		from: string | { email: string; name: string };
		to: string | string[];
		subject: string;
		html?: string;
		text?: string;
		replyTo?: string | { email: string; name: string };
	}): Promise<{ messageId: string }>;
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
