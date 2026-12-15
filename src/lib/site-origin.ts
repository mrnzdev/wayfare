import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

/** The address this copy of the site is served from (production, staging or local). */
export const siteOrigin = createIsomorphicFn()
	.server(() => new URL(getRequest().url).origin)
	.client(() => location.origin);
