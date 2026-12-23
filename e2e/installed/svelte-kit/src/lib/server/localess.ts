import { type ContentFetchParams, type ICache, localessClient, type LocalessRetryOptions } from '@localess/svelte';
import { LOCALESS_API_TOKEN } from '$app/env/private';
import { LOCALESS_ORIGIN, LOCALESS_SPACE_ID } from '$app/env/public';

const stored = new Map<string, unknown>();
const cache: ICache<unknown> = {
  get: key => stored.get(key),
  set: (key, value) => void stored.set(key, value),
  has: key => stored.has(key),
};
const retry: LocalessRetryOptions = { attempts: 2 };

const client = localessClient({
  origin: LOCALESS_ORIGIN,
  spaceId: LOCALESS_SPACE_ID,
  token: LOCALESS_API_TOKEN,
  cache,
  retry,
});

export function getPage(slug: string, params?: ContentFetchParams) {
  return client.getContentBySlug(slug, { resolveLink: true, ...params });
}
