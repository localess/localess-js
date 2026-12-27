<br/>
<br/>
<img src="https://raw.githubusercontent.com/localess/localess/main/docs/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# @localess/nuxt

The Nuxt module for [Localess](https://localess.app). Add one entry to `modules`, configure your space, and you get auto-registered schema
components, a server-side client that keeps your token on the server, and Visual Editor live sync.

It wraps [`@localess/vue`](../vue) — Nuxt is Vue, so the components, composables and helpers are that package's, and you import them from
`@localess/vue`. This module is the wiring. See
[ADR 011](https://github.com/localess/localess-js/blob/main/docs/decisions/011-nuxt-module-depends-on-vue.md).

## Requirements

- Node.js >= 24.0.0
- Nuxt 4

Upgrading from 4.x? Follow the [upgrade guide](https://github.com/localess/localess-js/blob/main/UPGRADING.md).

## Installation

```bash
# npm
npm install @localess/nuxt @localess/vue
npm install -D typescript # a new Nuxt app does not have it, and typed components need it

# yarn
yarn add @localess/nuxt @localess/vue

# pnpm
pnpm add @localess/nuxt @localess/vue
```

---

## Setup

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@localess/nuxt'],
  localess: {
    origin: 'https://cms.example.com',
    spaceId: 'your-space-id',

    // Stays on the server, read only by useLocalessServerClient().
    token: process.env.LOCALESS_API_TOKEN,

    // Components are registered from this folder: Page.vue serves the schema Page.
    componentsDir: '~/components/localess',

    enableSync: process.env.LOCALESS_PREVIEW === 'true', // only on the deployment editors use
  },
});
```

| Option          | Default   | Purpose                                                                           |
| --------------- | --------- | --------------------------------------------------------------------------------- |
| `origin`        | —         | Your Localess instance URL                                                        |
| `spaceId`       | —         | The space to read from                                                            |
| `token`         | —         | The token `useLocalessServerClient()` fetches with; stays on the server           |
| `version`       | published | `'draft'` makes `useLocalessServerClient()` read drafts (needs a Preview `token`) |
| `componentsDir` | none      | Folder of schema components; unset, no folder is read                             |
| `enableSync`    | `false`   | Visual Editor live sync                                                           |

---

## The token stays on the server

`token` is the module's only token. It goes to Nuxt's private runtime config, and only `useLocalessServerClient()` reads it, so it can be a
**Preview** token, which reads drafts. Components, asset URLs and live editing need no token, so none is in what a visitor downloads.

It can also arrive when the server starts, from `NUXT_LOCALESS_TOKEN`, so the build never has to see it.

Only a site with no server at all (`ssr: false` on a static host) has a token in the browser, a **Public** one: see SSR, SSG and SPA in
[nuxt.md](./docs/nuxt.md).

---

## Fetching on the server

`useLocalessServerClient()` is available in any server route, imported from the `#localess/server` alias:

```ts
// server/api/content.ts
import { LocalessApiError } from '@localess/vue';
import { useLocalessServerClient } from '#localess/server';

export default defineEventHandler(async event => {
  const client = useLocalessServerClient();
  const slug = (getQuery(event).slug as string) || 'home';

  try {
    return await client.getContentBySlug(slug, { locale: 'en', resolveLink: true });
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) {
      throw createError({ statusCode: 404, statusMessage: `Content not found for slug "${slug}".` });
    }
    throw error;
  }
});
```

Then fetch it from a page with `useAsyncData`:

```vue
<!-- app/pages/[...slug].vue -->
<script setup lang="ts">
import { LocalessDocument, type Content } from '@localess/vue';
import type { Page } from '~~/.localess/localess';

const route = useRoute();
const slug = Array.isArray(route.params.slug) ? route.params.slug.join('/') : route.params.slug || '';

const { data: content, error } = await useAsyncData(`content-${slug}`, () => $fetch<Content<Page>>('/api/content', { query: { slug } }));

if (error.value) {
  throw createError({ statusCode: error.value.statusCode ?? 500, fatal: true });
}
</script>

<template>
  <LocalessDocument v-if="content" :document="content" />
</template>
```

---

## Schema components

Every `.vue` file under `componentsDir` is registered for the schema its file name gives (`hero-banner.vue` serves `HeroBanner`): there is
no registry to keep in sync. A component receives its block as `data`:

```vue
<!-- app/components/localess/Page.vue -->
<script setup lang="ts">
import { LocalessComponent, LocalessRichText, type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/vue';
import type { Page } from '~~/.localess/localess';

const props = defineProps<LocalessSchemaProps<Page>>();
</script>

<template>
  <main v-bind="localessEditable(props.data)">
    <h1 v-bind="localessEditableField<Page>('title')">{{ props.data.title }}</h1>

    <div v-if="props.data.buttons?.length">
      <LocalessComponent
        v-for="button in props.data.buttons"
        :key="button._id"
        :data="button"
        :links="props.links"
        :references="props.references"
        :assets="props.assets"
        :locale="props.locale" />
    </div>

    <div v-if="props.data.content" v-bind="localessEditableField<Page>('content')">
      <LocalessRichText :content="props.data.content" />
    </div>
  </main>
</template>
```

Note the imports come from `@localess/vue`, not from this package (the components, composables, `findLink`, `findReference` and `findAsset`
are also auto-imported). Nested blocks go back through `<LocalessComponent>`, which resolves each one by its `_schema`; pass `links`,
`references`, `assets` and `locale` down with them, so a nested block can resolve its links with `findLink`.

---

## Visual Editor sync

With `enableSync: true` and the page running inside the Visual Editor iframe, `<LocalessDocument>` re-renders on every keystroke for its own
document (matched by `document.id`). `localessEditable` / `localessEditableField` supply the attributes that let an author click a block in
the preview and land on the right field.

---

## Related

- [`@localess/vue`](../vue) — the components, composables and helpers this module registers
- [`@localess/client`](../client) — the underlying SDK, which fetches the content
- [Nuxt playground](https://github.com/localess/localess-js/tree/main/playgrounds/nuxt-ssr) — a complete app with server rendering
- [Nuxt static playground](https://github.com/localess/localess-js/tree/main/playgrounds/nuxt-ssg) — the same app prerendered with
  `nuxt generate`
- [Nuxt browser-only playground](https://github.com/localess/localess-js/tree/main/playgrounds/nuxt-spa) — the same app with `ssr: false`,
  for a static host

## Documentation

| File                                            | Covers                                                                                                                                 |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [nuxt.md](./docs/nuxt.md)                       | **Start here:** SSR, SSG and SPA, each with a complete example, and where the token is                                                 |
| [setup.md](./docs/setup.md)                     | Install, every module option, the token, runtime config and environment variables                                                      |
| [fetching.md](./docs/fetching.md)               | `useLocalessServerClient()`, caching, slugs, locales, 404s, links, translations, a sitemap                                             |
| [components.md](./docs/components.md)           | Component registration and which schema a file serves, overrides, `fallbackComponent`, DevTools, `LocalessDocument`, schema components |
| [content-helpers.md](./docs/content-helpers.md) | `findLink`, `findReference`, `findAsset`, asset URLs, rich text and custom components                                                  |
| [visual-editor.md](./docs/visual-editor.md)     | A preview deployment, drafts, letting the editor frame your site, sync events                                                          |
| [api-reference.md](./docs/api-reference.md)     | Every export, auto-import and option                                                                                                   |

Guide on the Localess website: [Nuxt](https://localess.app/docs/frameworks/nuxt).

## AI coding agents

This package ships its documentation for AI coding agents: [`AGENTS.md`](./AGENTS.md) (rules and an index) and [`docs/`](./docs) (one file
per topic). They describe the version you installed. Agents do not search `node_modules` on their own, so in your app's folder run:

```bash
npx @localess/cli agents-md
```

It copies the rules and the doc index of each installed `@localess/*` package into your project's `AGENTS.md`, and makes `CLAUDE.md` import
it for Claude Code. Run it again after upgrading, or check it in CI with `--check`. It replaces the `SKILL.md` of 4.x, which is no longer
shipped: remove an `@node_modules/@localess/nuxt/SKILL.md` line from your agent instructions.

## License

[MIT](./LICENSE) © [Lessify](https://github.com/Lessify)
