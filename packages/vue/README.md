<br/>
<br/>
<img src="https://github.com/Lessify/localess/wiki/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# @localess/vue

The Vue 3 integration for [Localess](https://localess.app): a component registry that maps content schemas to your own components, rich text
rendering, and Visual Editor live sync.

Give it a `Content` response and it renders your components for you, recursively, with the attributes the Visual Editor needs to make each
block clickable.

**Two calls.** `defineLocaless()` sets up rendering and takes no token. `localessClient()` fetches: on your server, where the token stays,
or, in a browser-only app (SPA), in the browser with a **Public** token. Using Nuxt? [`@localess/nuxt`](../nuxt) wires all of this up for
you.

## Requirements

- Node.js >= 24.0.0
- Vue >= 3.4 (peer dependency)
- Vite 5, 6, 7, or 8, only for the `@localess/vue/vite` plugin (optional peer dependency)

Upgrading from 4.x? Follow the [upgrade guide](https://github.com/localess/localess-js/blob/main/UPGRADING.md).

## Installation

```bash
# npm
npm install @localess/vue vue

# yarn
yarn add @localess/vue vue

# pnpm
pnpm add @localess/vue vue
```

---

## Setup

Call `defineLocaless()` once in `main.ts`, before the app mounts, with the components that render your schemas:

```ts
// src/main.ts
import { defineLocaless } from '@localess/vue';
import { createApp } from 'vue';
import App from './App.vue';
import Button from './components/localess/Button.vue';
import Page from './components/localess/Page.vue';

defineLocaless({
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  components: { Page, Button },
  enableSync: import.meta.env.VITE_LOCALESS_PREVIEW === 'true', // only on the deployment editors use
});

createApp(App).mount('#app');
```

It takes no token. The client that fetches is a call of its own, in a file of its own:

```ts
// src/localess.ts, in an app that fetches in the browser
import { localessClient } from '@localess/vue';

export const client = localessClient({
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN,
});
```

> **Security:** a token the browser fetches with is in the JavaScript every visitor downloads, so use a **Public** token there: it reads
> published content only. A Preview token reads every draft: keep it in a file only your server loads. `localessClient()` throws for one in
> a browser.

The keys of `components` are your schema ids. `fallbackComponent` renders anything unregistered, instead of a message naming the schema;
`false` renders nothing. If your app renders on a server, call `defineLocaless()` there too: it holds the component registry.

---

## Rendering content

`<LocalessDocument>` takes a whole `Content` response and handles live sync; `<LocalessComponent>` renders a single block. From the
[Nuxt playground](../../playgrounds/nuxt-ssr):

```vue
<template>
  <LocalessDocument v-if="content" :document="content" />
</template>
```

A component for one schema receives its block as `data`, typed with `LocalessSchemaProps`:

```vue
<!-- components/localess/Page.vue -->
<script setup lang="ts">
import { LocalessComponent, LocalessRichText, type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/vue';
import type { Page } from '#shared/models/localess';

const props = defineProps<LocalessSchemaProps<Page>>();
</script>

<template>
  <main v-bind="localessEditable(props.data)" class="flex flex-col gap-4">
    <h1 v-bind="localessEditableField<Page>('title')">{{ props.data.title }}</h1>

    <div v-if="props.data.buttons?.length" class="flex gap-2">
      <LocalessComponent
        v-for="button in props.data.buttons"
        :key="button._id"
        :data="button"
        :links="props.links"
        :references="props.references"
        :assets="props.assets"
        :locale="props.locale" />
    </div>

    <div v-if="props.data.content" v-bind="localessEditableField<Page>('content')" class="prose">
      <LocalessRichText :content="props.data.content" />
    </div>
  </main>
</template>
```

Nested blocks go back through `<LocalessComponent>`, which looks each one up in the registry by its `_schema` — so `Page` never needs to
know what a `Button` is. Pass `links`, `references`, `assets` and `locale` down with each block: a `Button` resolves its link with
`findLink(props.links, props.data.link)`, which needs content fetched with `resolveLink: true`.

---

## Making content editable

`localessEditable(data)` marks a block and `localessEditableField<T>('name')` marks a field. Both return plain attribute objects, so they go
on with `v-bind`:

```vue
<button v-bind="localessEditable(data)" type="button">
  <span v-bind="localessEditableField<Button>('label')">{{ data.label }}</span>
</button>
```

`localessEditableField<T>` is typed against your content type, so a misspelled field name fails to compile rather than producing an
attribute the editor quietly ignores.

---

## Fetching content

In an app with no server, import your client and fetch in the browser:

```ts
import { client } from './localess';

const content = await client.getContentBySlug<Page>('home', { locale: 'en' });
```

With a server, create the client in a file only the server loads, and pass the result down:

```ts
import { localessClient } from '@localess/vue';

const client = localessClient({ origin, spaceId, token: process.env.LOCALESS_API_TOKEN! });
const content = await client.getContentBySlug('home');
```

`@localess/vue` re-exports what you need of `@localess/client`, `LocalessApiError` included, so you never import that package directly.

---

## Rich text

`<LocalessRichText :content="…" />` renders the Studio editor's JSON. `useLocalessRichText` and `renderRichText` / `renderRichTextToHtml`
are available when you need the value rather than a component. It's built on [`@localess/richtext`](../richtext) — **no TipTap at runtime**.

---

## Auto-registering components with Vite

Rather than listing every component by hand, the Vite plugin registers each `.vue` file in a folder you name, for the schema its file name
gives (`hero-banner.vue` serves `HeroBanner`), and calls `defineLocaless()` for you:

```ts
// vite.config.ts
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';
import { localess } from '@localess/vue/vite';

export default defineConfig(({ mode }) => ({
  plugins: [
    vue(),
    localess({
      origin: 'https://my-localess.web.app',
      spaceId: 'YOUR_SPACE_ID',
      enableSync: loadEnv(mode, process.cwd()).VITE_LOCALESS_PREVIEW === 'true', // only on the deployment editors use
      componentsDir: 'src/components/localess',
    }),
  ],
}));
```

```ts
// main.ts, in place of defineLocaless()
import 'virtual:localess';
```

`components` registers individual components by path, and always wins over a file of the same name. `fallbackComponent` is a path too, or
`false`. The plugin takes no token.

---

## Visual Editor sync

`useLocalessSync()` exposes the live-editing state when you need to react to editor events yourself. With `enableSync: true` and the page
running inside the Visual Editor iframe, `<LocalessDocument>` already re-renders on every keystroke for its own document (matched by
`document.id`) — most apps need nothing further. `useLocalessSync()` doesn't filter; for one document's edits use
`localessSyncOnDocument(documentId, callback)`, which calls `callback(data, event)` and returns an unsubscribe function (call it in
`onMounted`, remove it in `onScopeDispose`).

---

## Related

- [`@localess/nuxt`](../nuxt) — the Nuxt module wrapping this package
- [`@localess/client`](../client) — the underlying SDK, which fetches the content
- [`@localess/richtext`](../richtext) — the rich text model and renderer
- [Nuxt playground](../../playgrounds/nuxt-ssr) — the source of the examples above

## Documentation

Start with your framework's file. Each describes the three kinds of app, SSR, SSG and SPA: where to fetch, which token, and a complete
example.

| File                      | Covers                                                                           |
| ------------------------- | -------------------------------------------------------------------------------- |
| [vite.md](./docs/vite.md) | Vue with Vite: a browser-only app, and server rendering and prerendering by hand |
| [nuxt.md](./docs/nuxt.md) | Nuxt: use [`@localess/nuxt`](../nuxt), or set it up without the module           |

Shared by both:

| File                                            | Covers                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| [setup.md](./docs/setup.md)                     | `defineLocaless()` and `localessClient()`, tokens, registering components, generated types, slugs and locales |
| [components.md](./docs/components.md)           | `LocalessDocument`, `LocalessComponent`, writing a schema component, editor attributes                        |
| [visual-editor.md](./docs/visual-editor.md)     | Live editing, drafts, letting the editor frame your site, `useLocalessSync`, `localessSyncOnDocument`         |
| [vite-plugin.md](./docs/vite-plugin.md)         | `@localess/vue/vite`: components from a folder, the generated setup call, which schema a file serves          |
| [content-helpers.md](./docs/content-helpers.md) | `findLink`, `findReference`, `findAsset`, asset URLs, rich text and custom components                         |
| [api-reference.md](./docs/api-reference.md)     | Every export of both entry points                                                                             |

## AI coding agents

This package ships its documentation for AI coding agents: [`AGENTS.md`](./AGENTS.md) (rules and an index) and [`docs/`](./docs) (one file
per topic). They describe the version you installed. Agents do not search `node_modules` on their own, so in your app's folder run:

```bash
npx @localess/cli agents-md
```

It copies the rules and the doc index of each installed `@localess/*` package into your project's `AGENTS.md`, and makes `CLAUDE.md` import
it for Claude Code. Run it again after upgrading, or check it in CI with `--check`. It replaces the `SKILL.md` of 4.x, which is no longer
shipped: remove an `@node_modules/@localess/vue/SKILL.md` line from your agent instructions.

## License

[MIT](./LICENSE) © [Lessify](https://github.com/Lessify)
