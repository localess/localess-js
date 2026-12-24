# Fetching content

## On the server: `useLocalessServerClient()`

Returns a Localess client with `token`, for server code: routes and utilities in `server/`. Import it from `#localess/server` (the same
function is `@localess/nuxt/server`).

```typescript
// server/api/localess/page.get.ts
import { LocalessApiError } from '@localess/vue';
import { useLocalessServerClient } from '#localess/server';

export default defineEventHandler(async event => {
  const query = getQuery(event);
  const slug = typeof query.slug === 'string' ? query.slug : ''; // '' answers 404
  const locale = typeof query.locale === 'string' ? query.locale : undefined;
  try {
    return await useLocalessServerClient().getContentBySlug(slug, { locale, resolveLink: true });
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) {
      throw createError({ statusCode: 404, statusMessage: `No page at "${slug}"` });
    }
    throw error;
  }
});
```

- **One client per server process.** It is created on first use and kept, so its cache serves every request. That is safe because every
  caller uses the same token.
- **It reads the module's `version`:** published content by default, the latest drafts with `version: 'draft'` in `nuxt.config.ts`, which
  needs a Preview token as `token`. A call's own `version` overrides it.
- **Its cache** keeps responses `cacheTTL` seconds (5 minutes by default): a publish reaches visitors up to that much later. Set
  `cacheTTL: false` on the preview deployment. Never change what a fetch returns: the cache gives every request the same object, so the next
  visitor would see the change. Copy it first, with `structuredClone()`.
- **It throws** when called in the browser, or when `token` is not set, with a message naming the cause.

Its methods are those of `@localess/client`: `getContentBySlug`, `getContentById`, `getLinks`, `getTranslations`, `assetLink`,
`assetOriginalLink`, `assetDownloadLink`. Each throws on failure: `LocalessApiError` for an HTTP error, `LocalessNetworkError` when the API
cannot be reached.

## A catch-all page

```vue
<!-- app/pages/[...slug].vue -->
<script setup lang="ts">
import type { Content } from '@localess/vue';
import type { Page } from '~~/.localess/localess';

const route = useRoute();
const slug = computed(() => ([] as string[]).concat(route.params.slug ?? []).join('/') || 'home');

const { data: content, error } = await useFetch<Content<Page>>('/api/localess/page', { query: { slug } });
if (error.value) {
  throw createError({ statusCode: error.value.statusCode ?? 500, statusMessage: error.value.statusMessage, fatal: true });
}
</script>

<template>
  <LocalessDocument v-if="content" :document="content" />
</template>
```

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

- **404:** the route turns `LocalessApiError` with `status === 404` into a `404` response, and the page turns that into Nuxt's error page.
  `fatal: true` shows it after a client-side navigation too. (Nuxt 4 names these `statusCode` and `statusMessage`.)
- Nuxt sends the fetched content to the browser in its payload; nothing more is needed to hydrate.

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

`getLinks({ kind: 'document' })` lists every published document, with its `fullSlug`, for a sitemap or the routes to prerender.

### Static sites: `nuxt generate`

`nuxt generate` calls your server routes while it prerenders and stores their answers in each page's payload, so `token` is read during the
build only. A catch-all page has no fixed paths and the crawler finds only linked pages, so list the documents in the `prerender:routes`
hook. `nuxt.config.ts` runs before `#localess/server` exists: use `localessClient` from `@localess/vue` there, with the same values.

```typescript
// nuxt.config.ts
import { localessClient } from '@localess/vue';

const preview = process.env.LOCALESS_PREVIEW === 'true';

const LOCALESS = {
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!, // read by the build only
  version: preview ? ('draft' as const) : undefined,
};

export default defineNuxtConfig({
  modules: ['@localess/nuxt'],
  localess: { ...LOCALESS, enableSync: preview, componentsDir: '~/components/localess' },
  nitro: { prerender: { crawlLinks: false } },
  hooks: {
    async 'prerender:routes'({ routes }) {
      const links = await localessClient(LOCALESS).getLinks({ kind: 'document' });
      routes.add('/');
      for (const link of Object.values(links)) routes.add(`/${link.fullSlug}`);
    },
  },
});
```

`/` is added by hand because `getLinks()` returns documents: it has `/home`, which `findLink` returns for a link to the home document, but
not `/`. With the locale in the URL, add every page once per locale, and each locale's own home page: `/de`, `/de/home`, `/de/blog/a`. The
client does not list a space's locales: keep that list in your app.

`crawlLinks: false` matters: by default Nuxt also follows every link on the pages, and one that answers `404` fails the build. Editors can
cause that: `findLink` returns `/not-found` for a document that was deleted or is not published, and a folder has a path but no page. With
it off, Nuxt builds only the routes you add, so add your app's own pages too, such as `routes.add('/contact')`.

**Live editing works on a static site too:** the browser applies the edits, with no server. Generate the site twice:

- **The public site:** as above, with sync off. Its pages hold what the build fetched, so never build it with `version: 'draft'`.
- **A preview site for editors**, which the Visual Editor opens: generate it with `LOCALESS_PREVIEW=true` and a Preview token, for drafts
  and sync. Anyone who can open it can read those drafts, so do not make it public.

A static site is fixed at build time: outside the editor, the preview shows the drafts of its last build, and a document created since then
has no page. Rebuild it when content changes, or run the preview deployment on a server instead (`docs/visual-editor.md`).

### Without server rendering: `ssr: false`

With `ssr: false`, Nuxt renders every page in the browser. Whether the token stays private depends on what you deploy:

| Deployed as                           | Where to fetch                                                                                                                                                                              | Token in the browser |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `nuxt build`, with its server running | in a server route with `useLocalessServerClient()`, as above: the browser asks your server, never Localess                                                                                  | none                 |
| `nuxt generate`, as plain files       | in the browser, with a client of its own ([below](#in-the-browser)): no server is deployed, so there are no server routes, and a static host answers them with its fallback page or a `404` | a Public token       |

As plain files, leave `token` out of `localess`, have Nuxt write one empty page, and have the host answer every path it has no file for with
that page, `200.html`:

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  ssr: false,
  modules: ['@localess/nuxt'],
  localess: { origin: 'https://my-localess.web.app', spaceId: 'YOUR_SPACE_ID', componentsDir: '~/components/localess' }, // no token
  runtimeConfig: { public: { localessToken: '' } }, // NUXT_PUBLIC_LOCALESS_TOKEN sets it in the build: a Public token (pub_…)
  hooks: {
    'prerender:routes'({ routes }) {
      routes.clear(); // without this, Nuxt writes an empty page for each route it knows
    },
  },
});
```

The page fetches with `useBrowserClient()`, the composable [below](#in-the-browser). There is no server route to answer a `404`, so the page
tells a missing document from an outage itself:

```vue
<!-- app/pages/[...slug].vue -->
<script setup lang="ts">
import { LocalessApiError } from '@localess/vue';
import type { Page } from '~~/.localess/localess';

const route = useRoute();
const slug = ([] as string[]).concat(route.params.slug ?? []).join('/') || 'home';
const client = useBrowserClient();

const { data: content, error } = await useAsyncData(`content-${slug}`, async () => {
  try {
    return await client.getContentBySlug<Page>(slug, { resolveLink: true });
  } catch (reason) {
    if (reason instanceof LocalessApiError && reason.status === 404) return null; // no such page
    throw reason;
  }
});
</script>

<template>
  <LocalessDocument v-if="content" :document="content" />
  <p v-else-if="error" role="alert">The content could not be loaded. Try again later.</p>
  <h1 v-else>404: there is no page here</h1>
</template>
```

A Public token reads published content only, so in the Visual Editor a page starts from the published content and shows the draft a moment
later, when the editor sends its current state. A document that was never published stays a missing page. For drafts from the start, deploy
the preview with its server.

## In the browser

The module gives the browser no client and no token. An app that has to fetch there, such as a search as you type, creates its own client
with a **Public** token: it is in the page every visitor downloads. Declare the token in the public runtime config:

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@localess/nuxt'],
  runtimeConfig: { public: { localessToken: '' } }, // NUXT_PUBLIC_LOCALESS_TOKEN sets it: a Public token (pub_…)
});
```

```typescript
// app/composables/useBrowserClient.ts
import { localessClient, type LocalessClient } from '@localess/vue';

let client: LocalessClient | undefined;

export function useBrowserClient(): LocalessClient {
  const { localess, localessToken } = useRuntimeConfig().public;
  return (client ??= localessClient({ origin: localess.origin, spaceId: localess.spaceId, token: localessToken }));
}
```

```typescript
const client = useBrowserClient();
onMounted(async () => {
  translations.value = await client.getTranslations('en');
});
```

Prefer a server route for page content: the page renders on the server anyway, its token can read drafts, and no token reaches the browser.
