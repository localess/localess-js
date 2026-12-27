import { type ContentFetchParams, type ICache, localessClient, type LocalessRetryOptions } from '@localess/astro';
import { LOCALESS_API_TOKEN } from 'astro:env/server';

import { space } from './space.ts';

const stored = new Map<string, unknown>();
const cache: ICache<unknown> = {
  get: key => stored.get(key),
  set: (key, value) => void stored.set(key, value),
  has: key => stored.has(key),
};
const retry: LocalessRetryOptions = { attempts: 2 };

const client = localessClient({ ...space, token: LOCALESS_API_TOKEN, cache, retry });

export function getPage(slug: string, params?: ContentFetchParams) {
  return client.getContentBySlug(slug, { resolveLink: true, ...params });
}
