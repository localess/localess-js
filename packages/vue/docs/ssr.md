# Server-side rendering

`@localess/vue` renders; it does not decide where content is fetched. In a server-rendered app, fetch on the server with a client of your
own, and pass the result to `LocalessDocument` the way your framework passes server data to the page.

For Nuxt, `@localess/nuxt` does all of this from `nuxt.config.ts`, with the token split built in. This page is for Vue SSR set up by hand,
or a Nuxt app that does not use the module.

## Two clients, two tokens

| Client                                               | Token                         | Lives in                          |
| ---------------------------------------------------- | ----------------------------- | --------------------------------- |
| `localessClient(...)`, created in a server-only file | Public, or Preview for drafts | the server                        |
| The `Localess` plugin's                              | none, or Public               | the server and the browser bundle |

The plugin is still needed: it holds the component registry (`docs/setup.md`). Give it no `token` unless browser code fetches through
`useLocaless()`: a token passed to it ends up in the browser bundle, and even a Public token, which reads published content only, is then
readable by anyone.

```typescript
// server/localess.ts: imported only by server code
import { localessClient } from '@localess/vue';

const isPreview = process.env.LOCALESS_PREVIEW === 'true';

export const localess = localessClient({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_SERVER_TOKEN!, // Preview token on the preview deployment
  version: isPreview ? 'draft' : undefined,
  cacheTTL: isPreview ? false : 300,
});
```

Create it once per server process and reuse it: its cache belongs to the instance. Never import this file from a component: a file a
component imports can end up in the browser bundle, token included.

## Nuxt without `@localess/nuxt`

Fetch in a server route, so the token stays in the Nitro server:

```typescript
// server/api/localess/content.get.ts
import { LocalessApiError } from '@localess/vue';
import { localess } from '~~/server/localess';

export default defineEventHandler(async event => {
  const { slug, locale } = getQuery(event) as { slug: string; locale?: string };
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

Install the plugin in a Nuxt plugin, without a token: the page's content came from the server route.

```typescript
// app/plugins/localess.ts
import { Localess } from '@localess/vue';
import Page from '~/components/localess/Page.vue';

export default defineNuxtPlugin(nuxtApp => {
  const config = useRuntimeConfig().public.localess;
  nuxtApp.vueApp.use(Localess, {
    origin: config.origin,
    spaceId: config.spaceId,
    components: { Page },
    enableSync: config.preview,
  });
});
```

Nuxt sends the fetched content to the browser in its payload; `@localess/vue` needs no hydration step of its own.

## Vue SSR by hand

The same split: fetch with the server-only client before `renderToString`, serialize the result into the page with your other initial state,
and read it back on the client before mounting. Install `Localess` with the same options in the server's and the browser's `createSSRApp`.
Escape the serialized JSON for a `<script>` tag (at least `<` as `\u003c`): content is written by editors.
