# Caching

On your side, a request is cached by one of two layers, never both: the client's own cache, or your framework's, when the request carries
`fetchInit`. Localess also lets [browsers and CDNs](#what-browsers-and-cdns-cache) cache its answers, which matters in an SPA and behind a
CDN.

## The client's cache

On by default: in memory, per client instance, each response kept for 5 minutes, at most 1,000 responses (`DEFAULT_CACHE_MAX_ENTRIES`).
Storing a response drops the expired ones and, over the cap, the oldest.

```typescript
localessClient({ ...options, cacheTTL: 60 }); // 1 minute: content that changes often
localessClient({ ...options, cacheTTL: 3600 }); // 1 hour: content that rarely changes
localessClient({ ...options, cacheTTL: false }); // off: a preview deployment, which must show every edit
```

`cacheTTL` is in **seconds**. A cached response is served until it expires, so a published change reaches visitors up to `cacheTTL` seconds
later.

- The cache lives in one process. Serverless instances and parallel build workers each have their own.
- The cache key is the request URL without the token, its parameters sorted. `version`, `locale` and the `resolve*` flags are part of it.
- A response that failed is not cached: a page published now answers at its address at once. A menu from `getLinks`, cached before, lists it
  only when that response expires.

**Never change what a fetch returns.** Every caller gets the same object from the cache, so a `sort()`, a `delete` or a field you add stays
there until the response expires, and the next visitor's page shows it. Change a copy:

```typescript
const content = structuredClone(await client.getContentBySlug<Page>('home'));
content.data?.items?.sort(byDate); // or, without cloning: [...items].sort(byDate)
```

It is the same with a `cache` of your own that keeps objects in memory.

## Your own cache: `cache`

Pass any object with `get`, `set` and `has` (`ICache`). Its methods may return promises, so a Redis or KV store needs no wrapper. The client
reads with `get` alone: `undefined` or `null` is a miss. The cache you pass owns expiry, and `cacheTTL` is ignored.

```typescript
const client = localessClient({
  ...options,
  cache: {
    async has(key) {
      return (await redis.exists(key)) === 1;
    },
    async get(key) {
      const value = await redis.get(key);
      return value === null ? undefined : JSON.parse(value);
    },
    async set(key, value) {
      await redis.set(key, JSON.stringify(value), { EX: 300 });
    },
  },
});
```

The built-in implementations are exported:

| Class      | What it is                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------ |
| `TTLCache` | The default. `new TTLCache(ttlMs = 300000, maxEntries = 1000)`: note **milliseconds** here |
| `NoCache`  | Stores nothing; what `cacheTTL: false` uses                                                |
| `Cache`    | A plain map, unbounded and never expiring                                                  |

`cache: new TTLCache(60_000, 10_000)` keeps one minute and up to 10,000 responses.

**Never share one cache between a Public-token client and a Preview-token client.** The key leaves the token out, so the Public client would
be served drafts the Preview client stored, instead of the `403` the API would give it. Clients with tokens of the same type can share one.

## What browsers and CDNs cache

Localess answers a request for content, links or translations with a redirect to the address of the current version (`?cv=…`), and sends
cache headers for both. A server that calls `fetch` keeps neither, so there only the client's cache counts. A browser does (an SPA), and so
does a CDN or caching proxy in front of Localess:

| Answer                                                                 | Kept for                                   | So                                                                                                    |
| ---------------------------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Which version is current                                               | 60 seconds, or the token's Cache TTL       | a publish, or in a preview a save, shows up to that much later                                        |
| One version of a document, with its `links`, `references` and `assets` | 7 days; a change has an address of its own | nothing to do: a change to the document, or to one it links to, references or shows, is a new version |
| `404`: no such document, or not published                              | 10 minutes                                 | a page opened before its first publish can stay missing that long                                     |

All documents of a space share one version for published content and one for drafts, so after a publish each page is asked for once more.
**Before Localess 5.3.0** each document had its own: a change to a linked or referenced document or to an asset showed only once the page's
own document was published again, or after 7 days.

This adds to `cacheTTL`. Set a token's Cache TTL, in seconds, in Localess, in your space's Settings → Access Tokens; `0` makes every request
ask again. Give a preview deployment behind a CDN a token of its own with Cache TTL `0`: `cacheTTL: false` turns off the client's cache
only.

## Framework caching: `fetchInit`

`fetchInit` is passed to `fetch` on every request, for frameworks that extend `fetch`. Set it on the client, per call, or both: the per-call
value is merged over the client's.

```typescript
const client = localessClient({ ...options, fetchInit: { next: { revalidate: 60 } } });

await client.getContentBySlug('home', { fetchInit: { next: { revalidate: 5 } } });
```

| Field                          | Passed as                                                                    |
| ------------------------------ | ---------------------------------------------------------------------------- |
| `next: { revalidate?, tags? }` | `fetch(url, { next })`, the Next.js App Router data cache                    |
| `cache`                        | `fetch(url, { cache })`, a standard `RequestCache` mode such as `'no-store'` |

**A request with `fetchInit` skips the client's cache**, neither reading nor writing it: two caches over one request would serve content
after `revalidateTag()` cleared it. In Next.js, use `fetchInit` and leave the client's cache to code that runs outside Next.js's data cache.

## Cache tags

When `fetchInit.next` is set without `tags`, each request is tagged, broadest first:

```
localess                         every request
localess:space:<spaceId>         everything in one space
localess:links                   getLinks
localess:content:<contentId>     getContentById
localess:slug:<fullSlug>         getContentBySlug
localess:translations:<locale>   getTranslations
```

So in Next.js 16 `revalidateTag('localess:slug:home', 'max')` refreshes the home page with no bookkeeping. A `tags` array of your own
replaces these.

A document is tagged by how it was fetched: by slug with `getContentBySlug`, by id with `getContentById`. Revalidate the tag that matches,
or `localess:space:<spaceId>` to refresh everything.

`localessCacheTags(spaceId, target)` returns the same strings, for a webhook handler that revalidates what changed; the last one is the
narrowest. `LOCALESS_CACHE_TAG` is the first one, `'localess'`. The target (`LocalessCacheTarget`) is one of `{ kind: 'links' }`,
`{ kind: 'content', id }`, `{ kind: 'slug', slug }`, `{ kind: 'translations', locale }`.

```typescript
import { localessCacheTags } from '@localess/client';
import { revalidateTag } from 'next/cache';

export function revalidatePage(spaceId: string, fullSlug: string) {
  revalidateTag(localessCacheTags(spaceId, { kind: 'slug', slug: fullSlug }).at(-1)!, 'max');
}
```

Call it from the route that receives the Localess webhook, after checking its signature: [webhooks.md](webhooks.md) has the complete route.
