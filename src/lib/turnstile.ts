// Cloudflare Turnstile (bot check) on the public forms: what counts as a pass.

export const SITEVERIFY =
	"https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Cloudflare's published test secret (always passes): used only on a local dev server. */
export const TEST_SECRET = "1x0000000000000000000000000000000AA";

export type Siteverify = {
	success?: boolean;
	action?: string;
	hostname?: string;
	metadata?: { result_with_testing_key?: boolean };
};

export const isLocal = (hostname: string) =>
	hostname === "localhost" || hostname === "127.0.0.1";

/**
 * A siteverify answer passes when the token was solved for this form (`action`) on the site being
 * served (`hostname`). Test keys answer for "example.com" with no action: those pass only locally.
 */
export function verified(
	r: Siteverify,
	want: { action: string; hostname: string },
): boolean {
	if (r.success !== true) return false;
	if (r.metadata?.result_with_testing_key) return isLocal(want.hostname);
	return r.action === want.action && r.hostname === want.hostname;
}
