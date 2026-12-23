# Setup

## Install

```bash
npm install @localess/vue vue
```

Node.js 24 or later, Vue 3.4 or later. Vite 5 to 8 only for the `@localess/vue/vite` plugin.

For a Nuxt app, install `@localess/nuxt` instead: it wraps this package, configures it from `nuxt.config.ts`, and keeps the secret token on
the server.

## Tokens

Create tokens in the space's settings in Localess, under Tokens.

| Token                | Reads                               | Where it may go                                                      |
| -------------------- | ----------------------------------- | -------------------------------------------------------------------- |
| Public (`pub_…`)     | published content and translations  | the browser: the `Localess` plugin's `token`                         |
| Preview (`prv_…`)    | drafts as well (`version: 'draft'`) | server-only files, with their own `localessClient()` (`docs/ssr.md`) |
| Management (`mgt_…`) | nothing through this SDK            | `@localess/cli` only                                                 |

The `Localess` plugin's options end up in the browser bundle, so its token must be a Public token. Keep the values in environment variables;
with Vite, a variable reaches the browser only with the `VITE_` prefix, so give that prefix to the Public token alone.

`localessClient()`, and so the plugin, throws when it is created with a token that does not belong where it runs: a Preview token in the
browser, a Management token or one from before Localess 5.0.0 anywhere, or a Public token with `version: 'draft'`.
`localessTokenType(token)` and `localessTokenProblem(token, { runtime, version })` run the same check, to fail a build before a token
reaches it.

Only for a deployment that is not public, such as an internal preview site behind a login or a VPN, the plugin takes
`dangerouslyAllowPreviewTokenInBrowser: true`: a Preview token then runs in the browser, and the client logs a warning once. Every visitor
can still read the token and use it to read every draft of the space, so never set it on a public site.

## Install the plugin

Install `Localess` once, where the app is created, with the components that render your schemas:

```typescript
// main.ts
import { createApp } from 'vue';
import { Localess } from '@localess/vue';
import App from './App.vue';
import Page from './components/localess/Page.vue';
import Hero from './components/localess/Hero.vue';

const app = createApp(App);

app.use(Localess, {
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  token: import.meta.env.VITE_LOCALESS_TOKEN, // a Public token
  components: { Page, Hero },
  enableSync: import.meta.env.VITE_LOCALESS_PREVIEW === 'true',
});

app.mount('#app');
```

Install it in a server-rendered app too: the plugin holds the component registry `LocalessComponent` reads, wherever it renders. Without it
every block renders the "No component for schema …" message.

### Options

Every `localessClient` option of `@localess/client` (`origin`, `spaceId`, `token`, `version`, `cacheTTL`, `fetchInit`, `timeoutMs`, `retry`,
`fetch`, `debug`, `cache`), plus the ones below. `token` is optional here: without it the plugin registers the components and the sync but
creates no client, and `useLocaless()` throws, naming the cause. `useLocalessAssets()` still builds asset URLs: they need no token.

| Option              | Type                        | What it does                                                                                                                       |
| ------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `components`        | `Record<string, Component>` | The registry: schema id to the component that renders it                                                                           |
| `fallbackComponent` | `Component \| false`        | Renders a block whose schema has no component, instead of a message naming the schema; `false` renders nothing and logs no warning |
| `enableSync`        | `boolean`                   | Loads the Visual Editor sync script inside the editor's iframe and turns on live edits (`docs/visual-editor.md`)                   |

The registry, the client and the sync state are module-level: one per app, and one per server process in SSR. Install the plugin with the
same options on the server and in the browser.

## Check the configuration

In development, the plugin prints how it is configured, with `(default)` on what you did not set and `⚠` on a likely mistake, such as no
component registered:

```
[Localess] @localess/vue 5.0.0

  Origin          https://my-localess.web.app
  Space           your-space-id
  Token           Public, published content only
  Version         published (default)
  Components      12 registered
  Fallback        message naming the schema (default)
  Visual Editor   enabled
  Cache           5 minutes (default)
  Debug           disabled (default)
```

It prints once where the app runs: as a collapsed group in the browser's console, and in the terminal on a server. It shows the token's
type, never its value. In production it prints with `debug: true` only.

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

`useLocaless()` returns the plugin's client. Call it in `setup`:

```vue
<script setup lang="ts">
import { LocalessApiError, LocalessDocument, useLocaless, type Content } from '@localess/vue';
import { ref } from 'vue';
import type { Page } from '../.localess/localess';

const props = defineProps<{ slug: string; locale: string }>();
const client = useLocaless();
const content = ref<Content<Page>>();
const notFound = ref(false);

try {
  content.value = await client.getContentBySlug<Page>(props.slug, { locale: props.locale, resolveLink: true });
} catch (error) {
  if (error instanceof LocalessApiError && error.status === 404) notFound.value = true;
  else throw error;
}
</script>

<template>
  <NotFound v-if="notFound" />
  <LocalessDocument v-else-if="content" :document="content" />
</template>
```

A top-level `await` in `<script setup>` makes the component async: render it inside `<Suspense>`, or fetch in `onMounted` instead.

- **Slug:** the document's full slug with no leading or trailing `/` and no locale prefix. A router path `/blog/hello` becomes `blog/hello`;
  `/` is usually `home`, or whatever your space calls its start page. A slug with an empty segment throws a `404` without a request.
- **Locale:** pass the locale code; `content.locale` is the locale actually served.
- **Missing page:** `LocalessApiError` with `status === 404`. Rethrow anything else: `LocalessNetworkError` means the API could not be
  reached.
- **Translations:** `client.getTranslations(locale)` returns a flat key-to-text map.

`useLocaless()` throws when the plugin is not installed. Outside a component, keep a client of your own: `localessClient()`, re-exported
from `@localess/vue`.
