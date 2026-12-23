# Fetching content

Fetch in a page's frontmatter (or in `getStaticPaths`, an endpoint or middleware) with the client your app creates in `src/lib/localess.ts`
(`docs/setup.md`). It runs on the server, or at build time under static output: the token never reaches the browser. Components never fetch:
they get what the page fetched as props.

## A page rendered on request

Under `output: 'server'`, or for a page with `export const prerender = false`, fetch for each request:

```astro
---
// src/pages/[...slug].astro
import { LocalessApiError, type Content } from '@localess/astro';
import LocalessDocument from '@localess/astro/LocalessDocument.astro';
import Layout from '../layouts/Layout.astro';
import { client } from '../lib/localess.ts';
import type { Page } from '../../.localess/localess';

const slug = Astro.params.slug ?? 'home';

let content: Content<Page>;
try {
  content = await client.getContentBySlug<Page>(slug, { locale: 'en', resolveLink: true });
} catch (error) {
  if (error instanceof LocalessApiError && error.status === 404) {
    Astro.response.status = 404;
    return Astro.rewrite('/404');
  }
  throw error;
}
---

<Layout>
  <LocalessDocument document={content} />
</Layout>
```

`Astro.rewrite('/404')` renders your `src/pages/404.astro` at the requested URL. Rethrow every other error: a timeout or a `500` is not a
missing page.

## A page built ahead of time

Under static output (the default), list the pages in `getStaticPaths`. `getLinks()` returns every document and folder; keep the documents:

```astro
---
// src/pages/[...slug].astro
import type { Content } from '@localess/astro';
import LocalessDocument from '@localess/astro/LocalessDocument.astro';
import Layout from '../layouts/Layout.astro';
import { client } from '../lib/localess.ts';
import type { Page } from '../../.localess/localess';

export async function getStaticPaths() {
  const links = await client.getLinks({ kind: 'document' });
  return [
    { params: { slug: undefined }, props: { slug: 'home' } }, // `/`
    ...Object.values(links).map(link => ({ params: { slug: link.fullSlug }, props: { slug: link.fullSlug } })),
  ];
}

const { slug } = Astro.props as { slug: string };
const content: Content<Page> = await client.getContentBySlug<Page>(slug, { locale: 'en', resolveLink: true });
---

<Layout>
  <LocalessDocument document={content} />
</Layout>
```

- The home document is built twice, at `/` and at `/home`: `findLink` returns `/home` for a link to it.
- With the locale in the URL, list every page once per locale, and each locale's own home page: `de`, `de/home`, `de/blog/a`. The client
  does not list a space's locales: keep that list in your app.
- A fetch that fails stops the build, which is what you want: a page is never built half empty.
- New or changed content shows after the next build. Rebuild on publish, with a webhook from Localess to your host's build hook.
- `getLinks()` lists the published documents; with `version: 'draft'` (a Preview token), every document, published or not.
  `parentSlug: 'blog'` keeps what lies under one slug, and `excludeChildren: true` only its direct children, not deeper levels.

## Slugs, locales and missing pages

- **A slug** is the document's full slug in Localess, `blog/first-post`: no leading or trailing `/`. Map your site's root
  (`Astro.params.slug` is `undefined` there) to the slug of your home page.
- **`locale`** picks the translation (`'en'`, `'de'`); without it the space's default locale. `content.locale` is the locale the API served,
  after any fallback. `LocalessDocument` passes it to components, to format dates and numbers. Put the locale in your routes yourself:
  Localess slugs carry none. One the space does not have is not an error: Localess serves the default locale, so `/xx/about` would show a
  real page. Check it against your own list (the client does not list a space's locales):

  ```typescript
  // in the frontmatter of src/pages/[locale]/[...slug].astro
  const LOCALES = ['en', 'de'];
  const { locale, slug = 'home' } = Astro.params;
  if (!locale || !LOCALES.includes(locale)) {
    Astro.response.status = 404;
    return Astro.rewrite('/404');
  }
  // then fetch as above, with { locale }
  ```

- **`resolveLink: true`** (and `resolveReference`, `resolveAsset`) fill `content.links`, `content.references` and `content.assets`, which
  `findLink`, `findReference` and `findAsset` read (`docs/content-helpers.md`). Without them a content link resolves to `/not-found`. The
  `resolveAsset: true` option fills the metadata map; the `resolveAsset()` function builds a URL. They share a name only.
- **`getContentById(id, params)`** fetches by the document's ID, with the same parameters.
- **A missing document** throws `LocalessApiError` with `status === 404`; `error.status` tells it apart from other failures.
  `LocalessNetworkError` means the API could not be reached.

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
  shows a published change up to five minutes late; set `cacheTTL: false` on a preview deployment, or a lower value where that matters.
  Under static output the cache only saves requests during the build. Never change what a fetch returns: the cache gives every request the
  same object, so the next visitor would see the change. Copy it first, with `structuredClone()`.
