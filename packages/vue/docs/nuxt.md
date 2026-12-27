# Nuxt

**Use [`@localess/nuxt`](https://github.com/localess/localess-js/tree/main/packages/nuxt).** It wraps this package, configures it from
`nuxt.config.ts`, registers your components, and keeps the token on the server. Its own docs cover Nuxt with server rendering,
`nuxt generate` and `ssr: false`: `node_modules/@localess/nuxt/docs/`. Types and helpers still come from `@localess/vue`.

The rest of this page is for a Nuxt app that does not use the module.

## Without the module

| Call                                         | Token                         | Runs                             |
| -------------------------------------------- | ----------------------------- | -------------------------------- |
| `localessClient(...)`, in a server-only file | Public, or Preview for drafts | on the server                    |
| `defineLocaless(...)`, in a Nuxt plugin      | none                          | on the server and in the browser |

No token is then in what a visitor downloads.

The client is in a file only the server imports. Create it once and reuse it: its cache belongs to the instance.

```typescript
// server/localess.ts: imported only by server code
import { localessClient } from '@localess/vue';

const isPreview = process.env.LOCALESS_PREVIEW === 'true';

export const localess = localessClient({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!, // Preview token on the preview deployment
  version: isPreview ? 'draft' : undefined,
  cacheTTL: isPreview ? false : 300,
});
```

Fetch in a server route, so the token stays in the Nitro server:

```typescript
// server/api/localess/content.get.ts
import { LocalessApiError } from '@localess/vue';
import { localess } from '~~/server/localess';

export default defineEventHandler(async event => {
  const query = getQuery(event);
  const slug = typeof query.slug === 'string' ? query.slug : ''; // '' answers 404
  const locale = typeof query.locale === 'string' ? query.locale : undefined;
  try {
    return await localess.getContentBySlug(slug, { locale, resolveLink: true });
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) {
      throw createError({ statusCode: 404, statusMessage: `No page at "${slug}"` });
    }
    throw error;
  }
});
```

```vue
<!-- app/pages/[...slug].vue -->
<script setup lang="ts">
import { LocalessDocument } from '@localess/vue';

const route = useRoute();
const slug = computed(() => ([] as string[]).concat(route.params.slug ?? []).join('/') || 'home');

const { data: content, error } = await useFetch('/api/localess/content', { query: { slug } });
if (error.value) {
  throw createError({ statusCode: error.value.statusCode ?? 500, statusMessage: error.value.statusMessage, fatal: true });
}
</script>

<template>
  <LocalessDocument v-if="content" :document="content" />
</template>
```

`fatal: true` shows Nuxt's error page after a client-side navigation too. (Nuxt 4; later majors rename these to `status` and `statusText`
and still accept the old names.)

Set up rendering in a Nuxt plugin, which runs on the server and in the browser, with settings from the public runtime config:

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  runtimeConfig: {
    // Sent to the browser: no token here.
    public: {
      localess: {
        origin: process.env.LOCALESS_ORIGIN!,
        spaceId: process.env.LOCALESS_SPACE_ID!,
        preview: process.env.LOCALESS_PREVIEW === 'true',
      },
    },
  },
});
```

```typescript
// app/plugins/localess.ts
import { defineLocaless } from '@localess/vue';
import Page from '~/components/localess/Page.vue';

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig().public.localess;
  defineLocaless({
    origin: config.origin,
    spaceId: config.spaceId,
    components: { Page },
    enableSync: config.preview,
  });
});
```

Nuxt sends the fetched content to the browser in its payload; `@localess/vue` needs no hydration step of its own.

### SSG: `nuxt generate`

The same files work: the build calls the server route and saves its answer with the page, so the token is read by the build only. Nuxt does
not know the pages of a catch-all route, so list them:

```typescript
// nuxt.config.ts
import { localessClient } from '@localess/vue';

export default defineNuxtConfig({
  runtimeConfig: {
    // Sent to the browser: no token here.
    public: {
      localess: {
        origin: process.env.LOCALESS_ORIGIN!,
        spaceId: process.env.LOCALESS_SPACE_ID!,
        preview: process.env.LOCALESS_PREVIEW === 'true',
      },
    },
  },
  nitro: { prerender: { crawlLinks: false } },
  hooks: {
    async 'prerender:routes'({ routes }) {
      const client = localessClient({
        origin: process.env.LOCALESS_ORIGIN!,
        spaceId: process.env.LOCALESS_SPACE_ID!,
        token: process.env.LOCALESS_API_TOKEN!, // read by the build only
      });
      routes.add('/');
      for (const link of Object.values(await client.getLinks({ kind: 'document' }))) routes.add(`/${link.fullSlug}`);
    },
  },
});
```

By default Nuxt also follows every link on the pages, and one that answers `404` fails the build: a link to a folder, or to a document that
was deleted. With `crawlLinks: false` it builds only the routes you add, so add your app's own pages too.

### SPA: `ssr: false`

On a static host there is no server route: fetch in the browser, with a client of its own and a Public token. Keep the plugin above, and
take the token in the public runtime config, the `useBrowserClient()` composable, the page and the `prerender:routes` hook from
[the SPA example of `@localess/nuxt`](https://github.com/localess/localess-js/blob/main/packages/nuxt/docs/nuxt.md#spa-one-page-rendered-in-the-browser):
they work without the module, once the page imports `LocalessDocument` from `@localess/vue`.
