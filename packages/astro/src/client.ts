import { localessClient as createClient } from '@localess/client';

import type { LocalessClient, LocalessClientOptions } from './models/index.js';
import { logLocalessConfig } from './utils/index.js';

/**
 * Creates a client that fetches content, links and translations. It needs no `localess()` integration.
 *
 * Call it once, in a file of its own that only the server loads: the cache belongs to the client. Read the token there from
 * `astro:env/server`, which Astro refuses to bundle for the browser. It throws for a token that cannot work.
 *
 * In development it prints how it is configured, once: the token's type, never its value, the version it reads and its
 * cache. `debug: true` prints it in production too.
 *
 * @param options - The space, the token, and how to fetch and cache.
 * @returns The client.
 *
 * @example
 * ```ts
 * // src/lib/localess.ts
 * import { localessClient } from '@localess/astro';
 * import { LOCALESS_API_TOKEN } from 'astro:env/server';
 *
 * export const client = localessClient({
 *   origin: 'https://my-localess.web.app',
 *   spaceId: 'YOUR_SPACE_ID',
 *   token: LOCALESS_API_TOKEN,
 * });
 * ```
 */
export function localessClient(options: LocalessClientOptions): LocalessClient {
  const client = createClient(options);
  const { origin, spaceId, token, version, cacheTTL, cache, fetchInit, debug } = options;
  logLocalessConfig({ sdk: '@localess/astro', origin, spaceId, token, version, cacheTTL, cache, fetchInit, debug });
  return client;
}
