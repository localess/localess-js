import { type ContentFetchParams, type ICache, localessClient, type LocalessRetryOptions } from '@localess/vue';

export const space = { origin: import.meta.env.VITE_LOCALESS_ORIGIN, spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID };

const stored = new Map<string, unknown>();
const cache: ICache<unknown> = {
  get: key => stored.get(key),
  set: (key, value) => void stored.set(key, value),
  has: key => stored.has(key),
};
const retry: LocalessRetryOptions = { attempts: 2 };

const client = localessClient({ ...space, token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN, cache, retry });

export function getPage(slug: string, params?: ContentFetchParams) {
  return client.getContentBySlug(slug, { resolveLink: true, ...params });
}
