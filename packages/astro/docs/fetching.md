# Fetching content: slugs, locales, translations, drafts and caching

Fetch in a page's frontmatter (or in `getStaticPaths`, an endpoint or middleware) with the client your app creates in `src/lib/localess.ts`.
Components never fetch: they get what the page fetched as props. Complete examples of a page rendered on request and of one built ahead of
time are in [astro.md](astro.md). This page is about what they share.

## Slugs, locales and missing pages

- **A slug** is the document's full slug in Localess, `blog/first-post`: no leading or trailing `/`. Map your site's root
  (`Astro.params.slug` is `undefined` there) to the slug of your home page.
- **`locale`** picks the translation (`'en'`, `'de'`); without it the space's default locale. `content.locale` is the locale the API served,
  after any fallback. `LocalessDocument` passes it to components, to format dates and numbers. Put the locale in your routes yourself:
  Localess slugs carry none. One the space does not have is not an error: Localess serves the default locale, so `/xx/about` would show a
  real page. Under server output, check it against your own list (the client does not list a space's locales). A static site needs no check:
  a locale that `getStaticPaths` does not list has no page ([astro.md](astro.md#ssg-prerendered-pages)).

  ```typescript
  // in the frontmatter of src/pages/[locale]/[...slug].astro
  const LOCALES = ['en', 'de'];
  const { locale, slug = 'home' } = Astro.params;
  if (!locale || !LOCALES.includes(locale)) {
    Astro.response.status = 404;
    return Astro.rewrite('/404');
  }
  // then fetch as in docs/astro.md, with { locale }
  ```

- **`resolveLink: true`** (and `resolveReference`, `resolveAsset`) fill `content.links`, `content.references` and `content.assets`, which
  `findLink`, `findReference` and `findAsset` read (`docs/content-helpers.md`). Without them a content link resolves to `/not-found`. The
  `resolveAsset: true` option fills the metadata map; the `resolveAsset()` function builds a URL. They share a name only.
- **`getContentById(id, params)`** fetches by the document's ID, with the same parameters.
- **A missing document** throws `LocalessApiError` with `status === 404`; `error.status` tells it apart from other failures.
  `LocalessNetworkError` means the API could not be reached. The client prints each failed request to the server's log: a missing document
  as one line, anything else as a box with the cause and a hint.
- **Navigation:** `client.getLinks({ kind: 'document' })` returns a map of id to `{ name, fullSlug, parentSlug, … }`. `name` is the
  document's name in Localess, the same in every locale, and the map has no order you can rely on: sort it, and take a translated label from
  the document or from `getTranslations`.

## Translations

`getTranslations(locale)` returns the space's translations for a locale as a flat map of key to text:

```astro
---
import { client } from '../lib/localess.ts';

const t = await client.getTranslations('en');
---

<button>{t['cart.checkout'] ?? 'Checkout'}</button>
```

## Drafts and caching

- **Drafts:** `version: 'draft'` in `localessClient()` fetches the latest drafts everywhere, with a Preview token. A single fetch can
  override it either way with its own `version` (`{ version: 'published' }`, for instance). Use drafts only on the deployment editors use
  (`docs/visual-editor.md`).
- **Cache:** the client keeps each response for `cacheTTL` seconds (300 by default), in memory, per server process. A long-running server
  shows a published change up to five minutes late. Each response has its own clock, and a `404` is not kept: a page published now answers
  at its address at once, while a menu from `getLinks` lists it only when that response expires. Set `cacheTTL: false` on a preview
  deployment, or a lower value where that matters. Under static output the cache only saves requests during the build. Never change what a
  fetch returns: the cache gives every request the same object, so the next visitor would see the change. Copy it first, with
  `structuredClone()`.
- **A CDN in front of Localess caches too:** a publish takes up to a minute more to show there, or the token's Cache TTL (Settings → Access
  Tokens; `0` turns it off, for a preview deployment). A linked or referenced document or an asset that changed shows as soon as that too;
  before Localess 5.3.0 it could stay old there for up to 7 days, until the page's own document was published again. A server that fetches
  from Localess directly sees none of this.
