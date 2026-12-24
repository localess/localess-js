# `@localess/client`: guide for coding agents

The core SDK of the Localess headless CMS: it fetches content, links and translations
from the Localess API, builds asset URLs, and caches responses. This guide and the `docs/` folder next
to it ship with the package, so they describe the installed version. Prefer them to what you
remember: earlier majors had different APIs. Paths in this file, such as `docs/setup.md`, are relative
to the folder that holds it: the installed package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Use it, or a framework package?

| You are writing | Use |
|---|---|
| A React, Vue, Svelte, Angular, Nuxt or Astro app | that framework package: it wraps this one, re-exports `localessClient`, and has its own rules |
| A server route, a build script, a webhook handler, or a framework with no Localess package | `localessClient` from `@localess/client` |
| A browser-only app (SPA) in a framework with no Localess package | `localessClient` from `@localess/client`, with a Public token |
| Editable attributes, the Visual Editor sync script, editor events | `@localess/live-preview` (re-exported here only for older code) |

## Rules

- **Fetch on the server or in the build.** Only a browser-only app has the client in its browser code,
  with a Public token. In any other app no file that reaches the browser imports this package.
- **Tokens:** a Public token (`pub_`) reads published content and translations; a Preview token
  (`prv_`) also reads drafts and is needed for `version: 'draft'`. Every visitor can read a token in
  browser code, so `localessClient()` throws for a Preview token there. Do not silence it with
  `dangerouslyAllowPreviewTokenInBrowser`, which is for a site only editors can open. Management tokens (`mgt_…`) are for `@localess/cli`: it
  throws for one, for a value without a prefix, and for `version: 'draft'` with a Public token. Read
  tokens from environment variables.
- **Create one client per token and reuse it:** its cache belongs to the instance.
- **The fetching methods throw, never return empty data:** `LocalessApiError` for an HTTP error
  (`status === 404` for a missing slug: render your not-found page, rethrow the rest),
  `LocalessNetworkError` when the API is unreachable or the call was aborted (`aborted === true`).
- **Never change a fetched object** (`sort()`, `delete`, a new field): the cache gives every caller the
  same one, so the next visitor sees it. Copy it first, with `structuredClone()`.
- **`cacheTTL` is in seconds**, not milliseconds. A preview deployment uses `version: 'draft'` and
  `cacheTTL: false`. Never share one `cache` instance between a Public and a Preview client: the
  Public one would read cached drafts.
- **In Next.js, cache with `fetchInit`** (`{ next: { revalidate, tags } }`): a request carrying it
  bypasses the client's own cache, which `revalidateTag()` cannot clear.
- **Ask for what you read:** `resolveLink: true` before `findLink`, `resolveReference: true` before
  `findReference`, `resolveAsset: true` before `findAsset`. References resolve one level deep, and a
  deleted target is left out of the map without an error: both helpers return `undefined` for it.
- **Build asset URLs with `assetLink`**, which returns a re-encoded rendition; `assetOriginalLink` for
  the uploaded bytes, `assetDownloadLink` to make the browser save the file. Each gives `''` for an
  empty field. Escape `alt` and other text you put in an HTML string.
- **Type content through the generic:** `getContentBySlug<Page>('home')`, with `Page` from
  `npx @localess/cli type generate` or `InferContent` from `@localess/schema`. Without one, only
  `_id` and `_schema` type-check.

## Docs

Open only the file the task needs.

| File | Read it to |
|---|---|
| `docs/setup.md` | install; where the client may run; pick a token; every `localessClient` option; a preview deployment; type content |
| `docs/fetching.md` | fetch a document, links or translations; what `resolveReference`, `resolveLink`, `resolveAsset` return; `findLink`, `findReference` |
| `docs/assets.md` | build asset URLs; every transform parameter and `fit` mode; original and download links; `findAsset` |
| `docs/caching.md` | tune or replace the cache; browsers and CDNs; `fetchInit`; cache tags |
| `docs/webhooks.md` | refresh after a publish: events, signature |
| `docs/errors.md` | handle `LocalessApiError` and `LocalessNetworkError`; retries, timeouts, cancellation |
| `docs/visual-editor.md` | `syncScriptUrl`; the deprecated Visual Editor re-exports and where they moved |
| `docs/api-reference.md` | look up every export |
