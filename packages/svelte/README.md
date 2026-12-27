<br/>
<br/>
<img src="https://raw.githubusercontent.com/localess/localess/main/docs/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# @localess/svelte

The Svelte 5 integration for [Localess](https://localess.app): a component registry that maps content schemas to your own components, rich
text rendering, and Visual Editor live sync.

Hand it a `Content` response and it renders your components recursively, with the attributes the Visual Editor needs to make each block
clickable.

**ESM-only**, built with `svelte-package` and gated by `svelte-check`.

## Requirements

- Node.js >= 24.0.0
- Svelte ^5.0.0 (peer dependency)
- Vite 5, 6, 7, or 8, only for the `@localess/svelte/vite` plugin (optional peer dependency)

Upgrading from 4.x? Follow the [upgrade guide](https://github.com/localess/localess-js/blob/main/UPGRADING.md).

## Installation

```bash
# npm
npm install @localess/svelte svelte

# yarn
yarn add @localess/svelte svelte

# pnpm
pnpm add @localess/svelte svelte
```

---

## Setup

Call `defineLocaless()` once in your root layout, registering the components that render your schemas. From the
[SvelteKit playground](https://github.com/localess/localess-js/tree/main/playgrounds/svelte-kit-ssr):

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import { defineLocaless } from '@localess/svelte';
  import { LOCALESS_PREVIEW } from '$app/env/public'; // declared in src/env.ts: docs/setup.md
  import Button from '#lib/components/localess/Button.svelte';
  import Page from '#lib/components/localess/Page.svelte';

  let { children } = $props();

  defineLocaless({
    origin: 'https://cms.example.com',
    spaceId: 'your-space-id',

    enableSync: LOCALESS_PREVIEW, // only on the deployment editors use
    components: { Page, Button },
  });
</script>

{@render children()}
```

> **It takes no token:** the layout runs in the browser too. The client that fetches has the token, in a server-only file — see below.

The keys of `components` are your schema ids. `fallbackComponent` renders anything unregistered, instead of the "No component for schema …"
message; `false` renders nothing. Call `defineLocaless()` in server-rendered apps too: it holds the component registry. Every option:
[setup.md](./docs/setup.md).

### Or register components from a folder

The Vite plugin registers each `.svelte` file in a folder you name, for the schema its file name gives (`hero-banner.svelte` serves
`HeroBanner`), and calls `defineLocaless()` for you:

```ts
// vite.config.ts
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';
import { localess } from '@localess/svelte/vite';

export default defineConfig(({ mode }) => ({
  plugins: [
    localess({
      origin: 'https://cms.example.com',
      spaceId: 'YOUR_SPACE_ID',
      enableSync: loadEnv(mode, process.cwd(), 'LOCALESS_').LOCALESS_PREVIEW === 'true', // only on the deployment editors use
      componentsDir: 'src/lib/components/localess',
    }),
    sveltekit(),
  ],
}));
```

```svelte
<!-- src/routes/+layout.svelte: in place of the defineLocaless() call -->
<script lang="ts">
  import 'virtual:localess';

  let { children } = $props();
</script>

{@render children()}
```

Its settings are fixed when you build. To read them when the server starts, so one build serves the public site and the editors' preview,
call `defineLocaless()` yourself. When to use which: [vite-plugin.md](./docs/vite-plugin.md).

---

## Fetching content

Fetch server-side, where SvelteKit guarantees the token never reaches the client bundle:

```ts
// src/lib/server/localess.ts
import { localessClient } from '@localess/svelte';
import { LOCALESS_API_TOKEN } from '$app/env/private';

export const client = localessClient({
  origin: 'https://cms.example.com',
  spaceId: 'your-space-id',
  token: LOCALESS_API_TOKEN, // a Public token, or a Preview token to read drafts
});
```

```ts
// src/routes/[...slug]/+page.server.ts
import { LocalessApiError } from '@localess/svelte';
import { error } from '@sveltejs/kit';
import { client } from '#lib/server/localess.js';
import type { Page } from '../../../.localess/localess';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
  const slug = params.slug || 'home'; // `/` has no slug
  try {
    return { content: await client.getContentBySlug<Page>(slug, { locale: 'en', resolveLink: true }) };
  } catch (err) {
    if (err instanceof LocalessApiError && err.status === 404) {
      error(404, `No content for "${slug}"`);
    }
    throw err;
  }
};
```

`localessClient` is re-exported here so you never import `@localess/client` directly. `LocalessApiError` carries `status`, which is how you
tell a missing slug from a real failure. Declaring the variable: [setup.md](./docs/setup.md). Prerendering, and an app without a server:
[sveltekit.md](./docs/sveltekit.md).

---

## Rendering

`<LocalessDocument>` takes the whole response and handles live sync:

```svelte
<!-- src/routes/[...slug]/+page.svelte -->
<script lang="ts">
  import { LocalessDocument } from '@localess/svelte';
  let { data } = $props();
</script>

<LocalessDocument document={data.content} />
```

A component for one schema receives its block as `data`:

```svelte
<!-- src/lib/components/localess/Page.svelte -->
<script lang="ts">
  import {
    LocalessComponent,
    LocalessRichText,
    localessEditable,
    localessEditableField,
    type LocalessSchemaProps,
  } from '@localess/svelte';
  import type { Page } from '../../../../.localess/localess';

  let { data, links, references, assets, locale }: LocalessSchemaProps<Page> = $props();
</script>

<main {...localessEditable(data)}>
  <h1 {...localessEditableField<Page>('title')}>{data.title}</h1>

  {#if data.buttons?.length}
    <div>
      {#each data.buttons as button (button._id)}
        <LocalessComponent data={button} {links} {references} {assets} {locale} />
      {/each}
    </div>
  {/if}

  {#if data.content}
    <div {...localessEditableField<Page>('content')}>
      <LocalessRichText content={data.content} />
    </div>
  {/if}
</main>
```

Nested blocks go back through `<LocalessComponent>`, which looks each one up in the registry by its `_schema` — so `Page` never needs to
know what a `Button` is. `{...localessEditable(data)}` on the root element is what lets the Visual Editor select the block. Pass `links`,
`references`, `assets` and `locale` on to every nested block: without `links`, a content link in it leads to `/not-found`. More:
[components.md](./docs/components.md).

---

## Making content editable

Both helpers return an attribute object — **spread** it, so the attributes are in the server-rendered HTML:

- **`localessEditable`** gives the block's `data-ll-id` / `data-ll-schema`: `{...localessEditable(data)}` on its root element.
- **`localessEditableField`** gives a field's `data-ll-field`: `{...localessEditableField<Page>('title')}`.

`localessEditableField<T>` is typed against your content type, so a misspelled field name fails to compile rather than producing an
attribute the editor quietly ignores.

---

## Rich text

`<LocalessRichText content={…} />` renders the Localess editor's JSON. It's built on [`@localess/richtext`](../richtext) — **no TipTap at
runtime**. Add classes with `attributes={{ link: { class: 'link' } }}`, or replace an element with your own Svelte component:
`components={{ link: RichLink }}`. Both, with links, references and asset URLs (`resolveAsset(data.image)`):
[content-helpers.md](./docs/content-helpers.md).

---

## Visual Editor sync

With `enableSync: true` and the page running inside the Visual Editor iframe, `<LocalessDocument>` re-renders on every keystroke for its own
document (matched by `document.id`). The `localessSync` store is exported if you need to react to editor events yourself; it doesn't filter.
For one document's edits use `localessSyncOnDocument(documentId, callback)`, which calls `callback(data, event)` and returns an unsubscribe
function — return it from `$effect`. Drafts and letting the editor frame your site: [visual-editor.md](./docs/visual-editor.md).

---

## Related

- [`@localess/client`](../client) — the underlying SDK, which fetches the content
- [`@localess/richtext`](../richtext) — the rich text model and renderer
- [SvelteKit playground](https://github.com/localess/localess-js/tree/main/playgrounds/svelte-kit-ssr) — the source of the examples above
- [Svelte playground without SvelteKit](https://github.com/localess/localess-js/tree/main/playgrounds/svelte-spa) — an SPA with Vite alone

## Documentation

| File                                            | Covers                                                                                                         |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [sveltekit.md](./docs/sveltekit.md)             | **Start here** for SvelteKit: SSR, SSG and SPA, each with a complete example, and where the token is           |
| [vite.md](./docs/vite.md)                       | **Start here** for Svelte without SvelteKit: an SPA                                                            |
| [setup.md](./docs/setup.md)                     | `defineLocaless()`, `localessClient()`, tokens, environment variables, registering components, generated types |
| [vite-plugin.md](./docs/vite-plugin.md)         | `@localess/svelte/vite`: components from a folder, the generated setup call, which schema a file serves        |
| [fetching.md](./docs/fetching.md)               | Slugs, locales, missing pages, the parameters of a fetch                                                       |
| [components.md](./docs/components.md)           | `LocalessDocument`, `LocalessComponent`, writing a schema component, editor attributes                         |
| [visual-editor.md](./docs/visual-editor.md)     | Live editing, drafts, letting the editor frame your site, `localessSync`, `localessSyncOnDocument`             |
| [content-helpers.md](./docs/content-helpers.md) | `findLink`, `findReference`, `findAsset`, asset URLs, rich text and its components                             |
| [api-reference.md](./docs/api-reference.md)     | Every export                                                                                                   |

Guide on the Localess website: [SvelteKit](https://localess.app/docs/frameworks/sveltekit).

## AI coding agents

This package ships its documentation for AI coding agents: [`AGENTS.md`](./AGENTS.md) (rules and an index) and [`docs/`](./docs) (one file
per topic). They describe the version you installed. Agents do not search `node_modules` on their own, so in your app's folder run:

```bash
npx @localess/cli agents-md
```

It copies the rules and the doc index of each installed `@localess/*` package into your project's `AGENTS.md`, and makes `CLAUDE.md` import
it for Claude Code. Run it again after upgrading, or check it in CI with `--check`. It replaces the `SKILL.md` of 4.x, which is no longer
shipped: remove an `@node_modules/@localess/svelte/SKILL.md` line from your agent instructions.

## License

[MIT](./LICENSE) © [Lessify](https://github.com/Lessify)
