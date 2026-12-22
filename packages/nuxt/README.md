<br/>
<br/>
<img src="https://github.com/Lessify/localess/wiki/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# @localess/nuxt

The Nuxt module for [Localess](https://localess.app). Add one entry to `modules`, configure your space, and you get auto-registered schema
components, a server-side client that keeps your secret token on the server, and Visual Editor live sync.

It wraps [`@localess/vue`](../vue) — Nuxt is Vue, so the components, composables and helpers are that package's, and you import them from
`@localess/vue`. This module is the wiring. See [ADR 011](../../docs/decisions/011-nuxt-module-depends-on-vue.md).

## Requirements

- Node.js >= 24.0.0
- Nuxt 4

## Installation

```bash
# npm
npm install @localess/nuxt @localess/vue

# yarn
yarn add @localess/nuxt @localess/vue

# pnpm
pnpm add @localess/nuxt @localess/vue
```

---

## Setup

From the [Nuxt playground](../../playgrounds/nuxt-ssr):

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  future: { compatibilityVersion: 4 },
  modules: ['@localess/nuxt'],
  localess: {
    origin: 'https://demo.localess.org',
    spaceId: 'MmaT4DL0kJ6nXIILUcQF',

    // Stays on the server, read only by useLocalessServerClient().
    serverToken: process.env.LOCALESS_TOKEN,

    // Components are registered from this folder: Page.vue serves the schema Page.
    componentsDir: '~/components/localess',

    enableSync: true,
    debug: true,
  },
});
```

| Option          | Default   | Purpose                                                                                 |
| --------------- | --------- | --------------------------------------------------------------------------------------- |
| `origin`        | —         | Your Localess instance URL                                                              |
| `spaceId`       | —         | The space to read from                                                                  |
| `token`         | —         | **Public** token, exposed to the browser; only for `useLocaless()`                      |
| `serverToken`   | —         | **Secret** token, server-only                                                           |
| `version`       | published | `'draft'` makes `useLocalessServerClient()` read drafts (needs a Preview `serverToken`) |
| `componentsDir` | none      | Folder of schema components; unset, no folder is read                                   |
| `enableSync`    | `false`   | Visual Editor live sync                                                                 |

---

## The two-token split

This is the part worth understanding, because it's what keeps your tokens out of the browser.

- **`serverToken`** is secret and **never leaves the server**. Only `useLocalessServerClient()` can read it.
- **`token`** is public and **reaches the browser**. It's read-only and limited to published content and translations. `useLocaless()` uses
  it for client-side fetching.

**Set only `serverToken`** unless code in the browser fetches from Localess: fetch in server routes, and no token reaches the browser.
`<LocalessComponent>` renders your components either way; without `token`, only `useLocaless()` throws, and `useLocalessAssets()` still
builds asset URLs. Add `token` when you do need client-side fetching, and remember that anyone can read it.

Either token can also arrive when the server starts, from `NUXT_LOCALESS_SERVER_TOKEN` or `NUXT_PUBLIC_LOCALESS_TOKEN`, so the build never
has to see it: with neither set at build time, the module only warns.

> Never put a Preview token in `token`. Everything in `token` ends up in the page by design.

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
    return await client.getContentBySlug(slug, { locale: 'en' });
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
import type { Page } from '#shared/models/localess';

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
- [`@localess/client`](../client) — the underlying server-side SDK
- [Nuxt playground](../../playgrounds/nuxt-ssr) — the source of the examples above
- [Nuxt static playground](../../playgrounds/nuxt-ssg) — the same app prerendered with `nuxt generate`

## Documentation

| File                                            | Covers                                                                                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [setup.md](./docs/setup.md)                     | Install, every module option, the token split, runtime config and environment variables                                                    |
| [fetching.md](./docs/fetching.md)               | `useLocalessServerClient()` in server routes, a catch-all page, locales, 404s, caching, fetching in the browser                            |
| [components.md](./docs/components.md)           | Component registration and which schema a file serves, overrides, `fallbackComponentPath`, DevTools, `LocalessDocument`, schema components |
| [content-helpers.md](./docs/content-helpers.md) | `findLink`, `findReference`, `findAsset`, asset URLs, rich text and custom components                                                      |
| [visual-editor.md](./docs/visual-editor.md)     | A preview deployment, drafts, letting the editor frame your site, sync events                                                              |
| [api-reference.md](./docs/api-reference.md)     | Every export, auto-import and option                                                                                                       |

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
