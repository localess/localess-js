# Fetching content: the server client, slugs, locales, links

Complete examples of a server route and a page, for SSR, SSG and SPA, are in [nuxt.md](nuxt.md). This page is about what they share.

## `useLocalessServerClient()`

Returns a Localess client with `token`, for server code: routes and utilities in `server/`. Import it from `#localess/server` (the same
function is `@localess/nuxt/server`).

- **One client per server process.** It is created on first use and kept, so its cache serves every request. That is safe because every
  caller uses the same token.
- **It reads the module's `version`:** published content by default, the latest drafts with `version: 'draft'` in `nuxt.config.ts`, which
  needs a Preview token as `token`. A call's own `version` overrides it.
- **Its cache** keeps responses `cacheTTL` seconds (5 minutes by default): a publish reaches visitors up to that much later. Each response
  has its own clock, per locale too, and a `404` is not kept: a page published now answers at its address at once, while a menu from
  `getLinks` lists it only when that response expires. Set `cacheTTL: false` on the preview deployment. Never change what a fetch returns:
  the cache gives every request the same object, so the next visitor would see the change. Copy it first, with `structuredClone()`.
- **Browsers and CDNs cache too.** In an SPA, or with a CDN in front of Localess, a publish takes up to a minute more to show: Localess lets
  them keep which version is current for 60 seconds, or for the token's Cache TTL (Settings → Access Tokens; `0` turns it off). A linked or
  referenced document or an asset that changed shows as soon as that too; before Localess 5.3.0 it could stay old there for up to 7 days,
  until the page's own document was published again. A server that fetches from Localess directly sees none of this.
- **It throws** when called in the browser, or when `token` is not set, with a message naming the cause.

Its methods are those of `@localess/client`: `getContentBySlug`, `getContentById`, `getLinks`, `getTranslations`, `assetLink`,
`assetOriginalLink`, `assetDownloadLink`. Each throws on failure: `LocalessApiError` for an HTTP error, `LocalessNetworkError` when the API
cannot be reached. The server's log gets each failure too: a missing document as one line, anything else as a box with the cause and a hint.
A page's `createError({ fatal: true })` adds Nuxt's own lines.

## Slugs, locales and missing pages

- **Slug:** the document's full slug, with no leading or trailing `/` and no locale prefix: the route `/blog/hello` is `blog/hello`. The
  start page is whatever your space calls it (`home` here). A slug with an empty segment throws a `404` without a request.
- **Locale:** pass it as a query parameter and on to `getContentBySlug`; `content.locale` is the locale actually served. With
  `@nuxtjs/i18n`, take it from `useI18n().locale`. With a page of your own, `app/pages/[locale]/[...slug].vue`, check it in the server
  route: one the space does not have is not an error, Localess serves the default locale, so `/xx/about` would show a real page. The client
  does not list a space's locales, so keep the list in your app:

  ```typescript
  const LOCALES = ['en', 'de'];
  if (!locale || !LOCALES.includes(locale)) throw createError({ statusCode: 404, statusMessage: 'No such locale' });
  ```

- **404:** the route turns `LocalessApiError` with `status === 404` into a `404` response, and the page turns that into Nuxt's error page
  ([nuxt.md](nuxt.md#ssr-pages-rendered-on-a-server)). Rethrow every other error: an outage or a token problem is not a missing page.

## Links, translations, a sitemap

The same client serves them, from other server routes:

```typescript
// server/api/localess/translations.get.ts
import { useLocalessServerClient } from '#localess/server';

export default defineEventHandler(event => {
  const { locale } = getQuery(event) as { locale: string };
  return useLocalessServerClient().getTranslations(locale);
});
```

`getLinks({ kind: 'document' })` lists every published document, with its `fullSlug`, for a sitemap or the routes to prerender
([nuxt.md](nuxt.md#ssg-prerendered-pages)), or for a menu. `name` is the document's name in Localess, the same in every locale, and the map
has no order you can rely on: sort it, and take a translated label from the document or from `getTranslations`.

## In the browser

The module gives the browser no client and no token. A site with a server, or a prerendered one, needs none there: the page's content comes
from your server or from the page, and a server route can answer what a visitor asks for later. Only an SPA reads Localess in the browser,
with a client of its own and a Public token: [nuxt.md](nuxt.md#spa-one-page-rendered-in-the-browser).
