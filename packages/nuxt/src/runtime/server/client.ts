import type { LocalessClient } from '@localess/vue';
import { localessClient } from '@localess/vue';

import { useRuntimeConfig } from '#imports';

import type { PrivateModuleOptions, PublicModuleOptions } from '../../types';

let client: LocalessClient | undefined = undefined;

/**
 * Returns the Localess client that fetches with `token`.
 *
 * Only callable from server code — Nitro routes, server-side `useAsyncData`,
 * and `server/` utilities. The token lives in `runtimeConfig.localess`, which
 * Nuxt never sends to the browser, so it can be a Preview token, which reads drafts.
 *
 * The client is memoised for the lifetime of the server process, so its
 * in-memory cache is shared across requests. That is safe because every caller
 * uses the same token and therefore has identical permissions.
 *
 * @throws If called in the browser, or if `token` is not configured.
 */
export function useLocalessServerClient(): LocalessClient {
  if (typeof window !== 'undefined') {
    throw new Error(
      '[@localess/nuxt] useLocalessServerClient() was called in the browser. It reads `token`, which only the server has: move this call into a Nitro route, a `server/` utility, or a server-only branch. Only a site with no server (`ssr: false` on a static host) fetches in the browser, with a localessClient() of its own from @localess/vue and a Public token: see docs/nuxt.md in this package.'
    );
  }

  if (client) return client;

  const config = useRuntimeConfig();
  const { token, version, cacheTTL } = (config.localess ?? {}) as PrivateModuleOptions;
  const { origin, spaceId, debug } = (config.public.localess ?? {}) as PublicModuleOptions;

  if (!token) {
    throw new Error(
      '[@localess/nuxt] No `token` configured. Set `localess.token` in nuxt.config.ts (typically from process.env.LOCALESS_API_TOKEN), or `NUXT_LOCALESS_TOKEN` where the server runs, to use useLocalessServerClient().'
    );
  }

  const options = {
    origin,
    spaceId,
    token,
    version: resolveVersion(version),
    debug,
    cacheTTL: resolveCacheTTL(cacheTTL),
    __configPrinted: true,
  };
  client = localessClient(options);
  return client;
}

/**
 * Reads `version` from runtime config: `'draft'`, or unset, which arrives as `''`, for published content. Anything else
 * is ignored with a warning, rather than silently showing published content on a preview deployment.
 */
function resolveVersion(value: unknown): 'draft' | undefined {
  if (value === 'draft') return value;
  if (value === undefined || value === '') return undefined;
  console.warn(
    `[@localess/nuxt] Ignoring version ${JSON.stringify(value)}: it must be "draft", or empty for published content. The server client reads published content.`
  );
  return undefined;
}

/**
 * Reads `cacheTTL` from runtime config: seconds (`0` or more) or `false`. Unset arrives as `''`,
 * which Nuxt keeps so a `NUXT_LOCALESS_CACHE_TTL` variable can fill it, and means the default.
 * Anything else is ignored with a warning, rather than silently caching for the default 5 minutes.
 */
function resolveCacheTTL(value: unknown): number | false | undefined {
  if (value === false) return false;
  if (value === undefined || value === '') return undefined;
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
  console.warn(
    `[@localess/nuxt] Ignoring cacheTTL ${JSON.stringify(value)}: it must be a number of seconds (0 or more) or false. The server client caches for the default 300 seconds.`
  );
  return undefined;
}

/** @internal test-only helper to reset the memoised client between test cases. */
export function resetServerClientForTest(): void {
  client = undefined;
}
