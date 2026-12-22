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

**Rendering-only.** `@localess/vue` does not fetch data. In CSR you call the client yourself through `useLocaless()`; for SSR you fetch in
your own server route with a **secret** token. Using Nuxt? [`@localess/nuxt`](../nuxt) wires all of this up for you.

## Requirements

- Node.js >= 24.0.0
- Vue >= 3.4 (peer dependency)
- Vite 5, 6, 7, or 8, only for the `@localess/vue/vite` plugin (optional peer dependency)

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

Install the `Localess` plugin once, at your app root, and register the components that render your schemas:

```ts
// main.ts
import { createApp } from 'vue';
import { Localess } from '@localess/vue';
import App from './App.vue';
import Page from './components/localess/Page.vue';
import Button from './components/localess/Button.vue';

const app = createApp(App);

app.use(Localess, {
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  token: import.meta.env.VITE_LOCALESS_TOKEN, // public token — safe for the browser bundle
  components: { Page, Button },
  enableSync: true, // only meaningful inside the Visual Editor iframe
});

app.mount('#app');
```

> **Security:** this plugin runs in the browser, so only ever pass a **public** (read-only) token here, and only when the browser fetches. A
> secret token must never reach the client bundle — for server-side fetching use `localessClient` (re-exported from `@localess/vue`) inside
> a server route, and install the plugin without a `token`: it still registers your components.

The keys of `components` are your schema ids. `fallbackComponent` renders anything unregistered, instead of a message naming the schema;
`false` renders nothing. Install the plugin in server-rendered apps too: it holds the component registry.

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

In a CSR app, `useLocaless()` gives you the configured client:

```ts
import { useLocaless } from '@localess/vue';

const content = await useLocaless().getContentBySlug<Page>('home', { locale: 'en' });
```

For SSR, fetch on the server with a secret token and pass the result down. `localessClient` is re-exported here so you never import
`@localess/client` directly (and so are `findLink`, `findReference`, `findAsset` and `LocalessApiError`):

```ts
import { localessClient } from '@localess/vue';

const client = localessClient({ origin, spaceId, token: process.env.LOCALESS_TOKEN });
const content = await client.getContentBySlug('home');
```

---

## Rich text

`<LocalessRichText :content="…" />` renders the Studio editor's JSON. `useLocalessRichText` and `renderRichText` / `renderRichTextToHtml`
are available when you need the value rather than a component. It's built on [`@localess/richtext`](../richtext) — **no TipTap at runtime**.

---

## Auto-registering components with Vite

Rather than listing every component by hand, the Vite plugin registers each `.vue` file in a folder you name, for the schema its file name
gives (`hero-banner.vue` serves `HeroBanner`):

```ts
// vite.config.ts
import { localess } from '@localess/vue/vite';

export default defineConfig({
  plugins: [vue(), localess({ componentsDir: 'src/components/localess' })],
});
```

`components` registers individual components by path, and always wins over a file of the same name.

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
- [`@localess/client`](../client) — the underlying server-side SDK
- [`@localess/richtext`](../richtext) — the rich text model and renderer
- [Nuxt playground](../../playgrounds/nuxt-ssr) — the source of the examples above

## Documentation

| File                                            | Covers                                                                                                          |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [setup.md](./docs/setup.md)                     | Tokens, the `Localess` plugin and its options, registering components, generated types, fetching in the browser |
| [components.md](./docs/components.md)           | `LocalessDocument`, `LocalessComponent`, writing a schema component, editor attributes                          |
| [ssr.md](./docs/ssr.md)                         | Fetching on the server with a secret token, in Nuxt without `@localess/nuxt` or in Vue SSR                      |
| [visual-editor.md](./docs/visual-editor.md)     | Live editing, drafts, letting the editor frame your site, `useLocalessSync`, `localessSyncOnDocument`           |
| [vite-plugin.md](./docs/vite-plugin.md)         | `@localess/vue/vite`, the virtual registry, which schema a file serves                                          |
| [content-helpers.md](./docs/content-helpers.md) | `findLink`, `findReference`, `findAsset`, asset URLs, rich text and custom components                           |
| [api-reference.md](./docs/api-reference.md)     | Every export of both entry points                                                                               |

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
