# Nuxt

| Mode                                         | `nuxt.config.ts`                        | Who fetches, and when    | The token                              | Fetch in                                         |
| -------------------------------------------- | --------------------------------------- | ------------------------ | -------------------------------------- | ------------------------------------------------ |
| [SSR](#ssr-pages-rendered-on-a-server)       | the default, with `nuxt build`          | the server, on a request | on the server only                     | a server route, with `useLocalessServerClient()` |
| [SSG](#ssg-prerendered-pages)                | the list of pages, with `nuxt generate` | the build                | in the build only                      | the same server route                            |
| [SPA](#spa-one-page-rendered-in-the-browser) | `ssr: false`, with `nuxt generate`      | the browser              | in the browser, so only a Public token | the page, with a client of its own               |

In every mode the module registers the components and turns on live editing, with no token ([setup.md](setup.md)). The schema components
([components.md](components.md)) are the same too. The type `Page` comes from `@localess/cli` ([setup.md](setup.md#generated-types)).

## SSR: pages rendered on a server

```typescript
// nuxt.config.ts
const preview = process.env.LOCALESS_PREVIEW === 'true';

export default defineNuxtConfig({
  modules: ['@localess/nuxt'],
  localess: {
    origin: process.env.LOCALESS_ORIGIN!,
    spaceId: process.env.LOCALESS_SPACE_ID!,
    token: process.env.LOCALESS_API_TOKEN, // stays on the server
    componentsDir: '~/components/localess',
    version: preview ? 'draft' : undefined, // drafts on the preview deployment only: it needs a Preview token
    enableSync: preview,
    cacheTTL: preview ? false : 300,
  },
});
```

A server route fetches. Only code in `server/` can use `useLocalessServerClient()`:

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

The page asks that route, on the server for the first page and from the browser for the next ones, so Localess never gets a request from a
visitor's browser:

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

`fatal: true` shows Nuxt's error page after a client-side navigation too. (Nuxt 4 names these `statusCode` and `statusMessage`.) Nuxt sends
the fetched content to the browser in its payload; nothing more is needed to hydrate.

Locales in the URL, the cache, links and translations: [fetching.md](fetching.md). The deployment editors open:
[visual-editor.md](visual-editor.md#a-preview-deployment).

**Something a visitor types**, such as a search: answer it from a server route too, and call that with `$fetch`. The token stays on the
server.

## SSG: prerendered pages

Keep the server route and the page of [SSR](#ssr-pages-rendered-on-a-server). `nuxt generate` calls the route while it prerenders and stores
its answers in each page's payload, also for the navigations in the browser, so the token is read during the build only and no server is
deployed.

A catch-all page has no fixed paths and the crawler finds only linked pages, so list the documents in the `prerender:routes` hook.
`nuxt.config.ts` runs before `#localess/server` exists: use `localessClient` from `@localess/vue` there, with the same values.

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

Have the host answer an address it has no file for with `404.html`, which Nuxt writes too.

### Live editing on a static site

It works: the browser applies the edits, with no server. Generate the site twice:

- **The public site:** as above, with sync off. Its pages hold what the build fetched, so never build it with `version: 'draft'`.
- **A preview site for editors**, which the Visual Editor opens: generate it with `LOCALESS_PREVIEW=true` and a Preview token, for drafts
  and sync. Anyone who can open it can read those drafts, so do not make it public.

A static site is fixed at build time: outside the editor, the preview shows the drafts of its last build, and a document created since then
has no page. Rebuild it when content changes, or run the preview deployment on a server instead
([visual-editor.md](visual-editor.md#a-preview-deployment)).

**Rebuild on publish:** in Localess, in your space's Developers → Webhooks, add a webhook with your host's build hook as its URL and the
events `content.published`, `content.unpublished` and `translation.published`. `content.changed` also tells you of a deleted or moved page,
but comes with every saved draft too.

## SPA: one page rendered in the browser

With `ssr: false` and `nuxt generate`, the site is one empty page, and the browser renders every path and reads Localess itself. The browser
then needs a token: a **Public** one (`pub_…`), which every visitor can read in the files they download. `localessClient()` throws for a
Preview token there.

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  ssr: false,
  modules: ['@localess/nuxt'],
  localess: {
    origin: process.env.LOCALESS_ORIGIN!,
    spaceId: process.env.LOCALESS_SPACE_ID!,
    componentsDir: '~/components/localess',
  }, // no `token`: that option is for a server, and none is deployed
  runtimeConfig: { public: { localessToken: '' } }, // NUXT_PUBLIC_LOCALESS_TOKEN sets it in the build: a Public token
  hooks: {
    'prerender:routes'({ routes }) {
      routes.clear(); // without this, Nuxt writes an empty page for each route it knows
    },
  },
});
```

Have the host answer every path it has no file for with that page, `200.html`.

```typescript
// app/composables/useBrowserClient.ts
import { localessClient, type LocalessClient } from '@localess/vue';

let client: LocalessClient | undefined;

export function useBrowserClient(): LocalessClient {
  const { localess, localessToken } = useRuntimeConfig().public;
  return (client ??= localessClient({ origin: localess.origin, spaceId: localess.spaceId, token: localessToken }));
}
```

There is no server route to answer a `404`, so the page tells a missing document from an outage itself:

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

The rest of the page's data comes from the same client, such as `useBrowserClient().getTranslations('en')`.

A Public token reads published content only, so in the Visual Editor a page starts from the published content and shows the draft a moment
later, when the editor sends its current state. A document that was never published stays a missing page. For drafts from the start, make
the preview deployment an [SSR](#ssr-pages-rendered-on-a-server) one.

**`ssr: false` with `nuxt build`, on a server of your own,** needs no token in the browser. The browser renders the pages, but asks your
server routes for the content: keep the route, the page and `token` of [SSR](#ssr-pages-rendered-on-a-server).
