# Setup: `defineLocaless()`, `localessClient()` and the component registry

## Install

```bash
npm install @localess/vue vue
```

Node.js 24 or later, Vue 3.4 or later. ESM only. Vite 5 to 8 only for the `@localess/vue/vite` plugin.

For a Nuxt app, install `@localess/nuxt` instead: it wraps this package, configures it from `nuxt.config.ts`, and keeps the token on the
server.

## Two calls: one renders, one fetches

|               | `defineLocaless()`                                                            | `localessClient()`                                            |
| ------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Does          | sets which component renders which schema, live editing, and where assets are | returns a client that fetches content, links and translations |
| Takes a token | no                                                                            | yes                                                           |
| Call it       | in `main.ts`, before the app mounts                                           | once, in a file of its own, on the side that fetches          |
| Returns       | nothing                                                                       | the `LocalessClient`                                          |

Neither needs the other. Live editing needs no token either: the Visual Editor sends the edits to the page.

| App                              | `defineLocaless()`                  | `localessClient()`                        |
| -------------------------------- | ----------------------------------- | ----------------------------------------- |
| Browser only, such as a Vite SPA | in `main.ts`, or by the Vite plugin | in `src/localess.ts`, with a Public token |
| Rendered on a server             | on the server and in the browser    | in a server-only file (`docs/ssr.md`)     |

## `defineLocaless()`

```typescript
// src/main.ts
import { defineLocaless } from '@localess/vue';
import { createApp } from 'vue';
import App from './App.vue';
import Hero from './components/localess/Hero.vue';
import Page from './components/localess/Page.vue';

defineLocaless({
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  components: { Page, Hero },
  enableSync: import.meta.env.VITE_LOCALESS_PREVIEW === 'true', // only on the deployment editors use: docs/visual-editor.md
});

createApp(App).mount('#app');
```

- **Before anything renders:** without it, every block shows the "No component for schema …" message.
- **It is not a Vue plugin:** there is no `app.use()`. The settings belong to the module, so there is one set per page, and one per server
  process. An app rendered on a server calls it on both sides with the same options.
- Calling it again replaces the components and settings.
- **With Vite, the plugin can make this call**, with the components of a folder: `import 'virtual:localess'` replaces it
  (`docs/vite-plugin.md`).

| Option (`LocalessOptions`) | Default  | What it does                                                                                                                             |
| -------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `origin`                   | required | The Localess origin, with protocol: `https://my-localess.web.app`                                                                        |
| `spaceId`                  | required | The space ID, from the space settings                                                                                                    |
| `components`               | none     | The registry: schema id to the component that renders it                                                                                 |
| `fallbackComponent`        | none     | Rendered for a schema with no component, instead of the "No component for schema …" message; `false` renders nothing and logs no warning |
| `enableSync`               | `false`  | Loads the Visual Editor sync script, in the browser inside an iframe (`docs/visual-editor.md`)                                           |
| `debug`                    | `false`  | Turns on the sync script's messages, and prints the configuration in production too                                                      |

## `localessClient()`

```typescript
// src/localess.ts
import { localessClient } from '@localess/vue';

export const client = localessClient({
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN, // in the browser: a Public token
});
```

Create one client and share it: each has its own cache. It fetches nothing until you call it. It takes every option of `@localess/client`
(`LocalessClientOptions`): `origin`, `spaceId`, `token`, `version`, `cacheTTL`, `cache`, `fetchInit`, `timeoutMs`, `retry`, `fetch` and
`debug`, which logs each request.

Keep the values in environment variables. With Vite, a variable reaches the browser only with the `VITE_` prefix: never give that prefix to
a Preview token.

## The token

Create tokens in the space's settings in Localess, under Tokens.

| Token                | Reads                                   | Where to use it                                                |
| -------------------- | --------------------------------------- | -------------------------------------------------------------- |
| Public (`pub_…`)     | published content and translations only | anywhere, the browser included                                 |
| Preview (`prv_…`)    | drafts and published content            | on the server only: in the browser, every visitor reads drafts |
| Management (`mgt_…`) | nothing this SDK uses                   | `@localess/cli` only, never an app                             |

The token is in the browser only when the browser fetches: it is then in the JavaScript every visitor downloads, so use a Public token. With
a Preview token, every visitor could read every draft of the space, so `localessClient()` throws for one in a browser.

It also throws for a token that cannot work: a Management token, one from before Localess 5.0.0, which has no prefix, and a Public token
with `version: 'draft'`. `localessTokenType(token)` and `localessTokenProblem(token, { version })` run the same check in code of your own.

**A browser-only app that only editors can open**, such as a preview behind a login, can still use a Preview token: set
`dangerouslyAllowPreviewTokenInBrowser: true` next to `version: 'draft'` in `localessClient()`, and the error becomes a warning in the
console. Try it with a Public token first: the Visual Editor sends the current draft of a published document to the page. Only a document
that was never published needs the Preview token: without it, it is not found. Never set the option on a public site.

Keep the app's token out of `LOCALESS_TOKEN`: `@localess/cli` reads that variable, with `LOCALESS_SPACE` and `LOCALESS_ORIGIN`, as its
Management token. These docs use `LOCALESS_API_TOKEN` on a server.

## Check the configuration

In development, `defineLocaless()` prints how it is configured, with `(default)` on what you did not set and `⚠` on a likely mistake, such
as no component registered:

```
[Localess] @localess/vue 5.0.0

  Origin          https://my-localess.web.app
  Space           your-space-id
  Components      12 registered
  Fallback        message naming the schema (default)
  Visual Editor   enabled
  Debug           disabled (default)
```

`localessClient()` prints its own part, with the token's type and never its value:

```
[Localess] @localess/vue 5.0.0 client

  Origin    https://my-localess.web.app
  Space     your-space-id
  Token     Public, published content only
  Version   published (default)
  Cache     5 minutes (default)
  Debug     disabled (default)
```

Each prints once where the call runs: as a collapsed group in the browser's console, and in the terminal on a server. In production they
print with `debug: true` only.

## Register components

The keys of `components` are the schema ids from Localess, spelled exactly: a block whose `_schema` is `HeroBanner` renders the component
registered as `HeroBanner`. To register every `.vue` file in a folder, or to match `hero-banner` to `HeroBanner.vue`, use the Vite plugin
(`docs/vite-plugin.md`).

Writing a schema component: `docs/components.md`.

## Generated types

```bash
npx @localess/cli login          # once: origin, space ID and a Management token
npx @localess/cli type generate  # writes .localess/localess.d.ts
```

Each schema becomes a type named after its id (`HeroBanner`). Import schema types from the generated file, and `Content`,
`LocalessSchemaProps` and the other SDK types from `@localess/vue`. With schemas written in code with `@localess/schema`, use its
`InferContent` instead.

## Fetch content in the browser

In an app with no server, import the client of `src/localess.ts` where you fetch, and fetch again when the slug or the locale changes: Vue
Router keeps the component when only the route's parameters change.

```vue
<script setup lang="ts">
import { LocalessApiError, LocalessDocument, type Content } from '@localess/vue';
import { ref, watch } from 'vue';
import type { Page } from '../.localess/localess';
import { client } from './localess';

const props = defineProps<{ slug: string; locale: string }>();
const content = ref<Content<Page>>();
const failure = ref<'missing' | 'down'>();

watch(
  () => [props.slug, props.locale] as const,
  async ([slug, locale], _previous, onCleanup) => {
    let current = true;
    onCleanup(() => (current = false)); // a slow answer must not replace the page the visitor is on now
    try {
      const loaded = await client.getContentBySlug<Page>(slug, { locale, resolveLink: true });
      if (!current) return;
      content.value = loaded;
      failure.value = undefined;
    } catch (error) {
      if (current) failure.value = error instanceof LocalessApiError && error.status === 404 ? 'missing' : 'down';
    }
  },
  { immediate: true }
);
</script>

<template>
  <NotFound v-if="failure === 'missing'" />
  <p v-else-if="failure" role="alert">The content could not be loaded. Try again later.</p>
  <LocalessDocument v-else-if="content" :document="content" />
</template>
```

The previous page stays until the next one is there.

- **Slug:** the document's full slug with no leading or trailing `/` and no locale prefix. A router path `/blog/hello` becomes `blog/hello`;
  `/` is usually `home`, or whatever your space calls its start page. A slug with an empty segment throws a `404` without a request.
- **Locale:** pass the locale code; `content.locale` is the locale actually served. One the space does not have is not an error: Localess
  serves the default locale, so `/xx/about` would show a real page. With the locale in the URL, let the route accept only yours, and send
  the rest to your not-found page (the client does not list a space's locales):

  ```typescript
  const routes = [
    { path: '/', redirect: '/en' },
    { path: '/:locale(en|de)/:path(.*)*', component: CmsPage }, // slug: [route.params.path ?? []].flat().join('/') || 'home'
    { path: '/:rest(.*)*', component: NotFound },
  ];
  ```

- **Missing page:** `LocalessApiError` with `status === 404`. Anything else is a failure, such as `LocalessNetworkError` when the API could
  not be reached: a page that exists must not look missing because Localess is down.
- **Translations:** `client.getTranslations(locale)` returns a flat key-to-text map.
