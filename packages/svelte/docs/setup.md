# Setup: `defineLocaless()`, `localessClient()` and the component registry

## Install

```bash
npm install @localess/svelte svelte
```

Node.js 24 or later, Svelte 5. ESM only. Works in SvelteKit and in a plain Svelte app. Vite 5 to 8 only for the `@localess/svelte/vite`
plugin.

## Two calls: one renders, one fetches

|               | `defineLocaless()`                                                            | `localessClient()`                                            |
| ------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Does          | sets which component renders which schema, live editing, and where assets are | returns a client that fetches content, links and translations |
| Takes a token | no                                                                            | yes                                                           |
| Call it       | at the top of the root layout's `<script>`                                    | once, in a file of its own, on the side that fetches          |
| Returns       | nothing                                                                       | the `LocalessClient`                                          |

Neither needs the other. The root layout runs on the server and in the browser. With the client in `src/lib/server/`, no token is in the
files a visitor downloads. Live editing needs no token either: the Visual Editor sends the edits to the page.

| App                                                 | `defineLocaless()`                                    | `localessClient()`                                                             |
| --------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| SvelteKit, server-rendered or prerendered           | in `src/routes/+layout.svelte`                        | in `src/lib/server/localess.ts`, which SvelteKit never bundles for the browser |
| Browser only (`ssr = false`, or a plain Svelte app) | in `src/routes/+layout.svelte`, or the root component | in `src/lib/localess.ts`, with a Public token                                  |

## `defineLocaless()`

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import { defineLocaless } from '@localess/svelte';
  import { LOCALESS_ORIGIN, LOCALESS_PREVIEW, LOCALESS_SPACE_ID } from '$app/env/public';
  import type { Snippet } from 'svelte';
  import Page from '#lib/components/localess/Page.svelte';
  import Hero from '#lib/components/localess/Hero.svelte';

  let { children }: { children: Snippet } = $props();

  defineLocaless({
    origin: LOCALESS_ORIGIN,
    spaceId: LOCALESS_SPACE_ID,
    components: { Page, Hero },
    enableSync: LOCALESS_PREVIEW, // only on the deployment editors use: docs/visual-editor.md
  });
</script>

{@render children()}
```

`#lib` is SvelteKit 3's alias for `src/lib`, declared in `package.json` (`"imports": { "#lib/*": "./src/lib/*" }`). On SvelteKit 2, write
`$lib` instead.

- **Before anything renders:** the top of the root layout's `<script>` runs first. `onMount` and `$effect` are too late, and never run on
  the server.
- **Both sides:** `LocalessComponent` needs the registry on the server and in the browser, and the layout runs on both. A
  `+layout.server.ts` runs on the server only.
- Calling it again replaces the components and settings.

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
// src/lib/server/localess.ts
import { localessClient } from '@localess/svelte';
import { LOCALESS_API_TOKEN } from '$app/env/private';
import { LOCALESS_ORIGIN, LOCALESS_PREVIEW, LOCALESS_SPACE_ID } from '$app/env/public';

export const client = localessClient({
  origin: LOCALESS_ORIGIN,
  spaceId: LOCALESS_SPACE_ID,
  token: LOCALESS_API_TOKEN, // a Preview token on the preview deployment, a Public token on production
  version: LOCALESS_PREVIEW ? 'draft' : undefined,
  cacheTTL: LOCALESS_PREVIEW ? false : 300,
});
```

Create one client and share it: each has its own cache. Never change what a fetch returns: the cache gives every request the same object, so
the next visitor would see the change. Copy it first, with `structuredClone()`. It fetches nothing until you call it (`docs/sveltekit.md`).
It takes every option of `@localess/client` (`LocalessClientOptions`): `origin`, `spaceId`, `token`, `version`, `cacheTTL`, `cache`,
`fetchInit`, `timeoutMs`, `retry`, `fetch` and `debug`, which logs each request.

### The environment variables

SvelteKit 3 reads the variables you declare in `src/env.ts`:

```typescript
// src/env.ts
import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  LOCALESS_ORIGIN: { public: true },
  LOCALESS_SPACE_ID: { public: true },
  LOCALESS_PREVIEW: { public: true, schema: value => value === 'true' },
  LOCALESS_API_TOKEN: {}, // private: SvelteKit refuses to bundle it for the browser
});
```

They are read when the server starts, so one build serves the public site and the preview deployment. The build checks them too, and stops
when one is missing: give it a placeholder token, such as `pub_build`, where the real one is not at hand. On SvelteKit 2, use
`$env/dynamic/private` and `$env/dynamic/public`, whose public names start with `PUBLIC_`. It cannot read those while it prerenders: for a
prerendered site, use `$env/static/private` and `$env/static/public`, whose values are fixed when you build.

## The token

Create tokens in Localess, in your space's Settings → Access Tokens.

| Token                | Reads                                   | Where to use it                                                |
| -------------------- | --------------------------------------- | -------------------------------------------------------------- |
| Public (`pub_…`)     | published content and translations only | anywhere, the browser included                                 |
| Preview (`prv_…`)    | drafts and published content            | on the server only: in the browser, every visitor reads drafts |
| Management (`mgt_…`) | nothing this SDK uses                   | `@localess/cli` only, never an app                             |

Use a Preview token for the deployment editors open in the Visual Editor, with `version: 'draft'`, so the page shows unpublished changes. A
site that shows only published content can use either on the server.

The token is in the browser only when the browser fetches: it is then in the JavaScript every visitor downloads, so use a Public token. With
a Preview token, every visitor could read every draft of the space, so `localessClient()` throws for one in a browser.

It also throws for a token that cannot work: a Management token, one from before Localess 5.0.0, which has no prefix, and a Public token
with `version: 'draft'`. `localessTokenType(token)` and `localessTokenProblem(token, { version })` run the same check in code of your own.

**A browser-only app that only editors can open**, such as a preview behind a login, can still use a Preview token: set
`dangerouslyAllowPreviewTokenInBrowser: true` next to `version: 'draft'` in `localessClient()`, and the error becomes a warning in the
console. Try it with a Public token first: the Visual Editor sends the current draft of a published document to the page. Only a document
that was never published needs the Preview token: without it, it is not found. Never set the option on a public site.

Keep the app's token out of `LOCALESS_TOKEN`: `@localess/cli` reads that variable, with `LOCALESS_SPACE` and `LOCALESS_ORIGIN`, as its
Management token. These docs use `LOCALESS_API_TOKEN`.

## Check the configuration

In development, `defineLocaless()` prints how it is configured, with `(default)` on what you did not set and `⚠` on a likely mistake, such
as no component registered:

```
[Localess] @localess/svelte 5.0.0

  Origin          https://my-localess.web.app
  Space           your-space-id
  Components      12 registered
  Fallback        message naming the schema (default)
  Visual Editor   enabled
  Debug           disabled (default)
```

`localessClient()` prints its own part, with the token's type and never its value:

```
[Localess] @localess/svelte 5.0.0 client

  Origin    https://my-localess.web.app
  Space     your-space-id
  Token     Preview, can read drafts
  Version   draft
  Cache     disabled
  Debug     disabled (default)
```

Each prints once where the call runs: in the terminal on a server, as a collapsed group in the browser's console. In production they print
with `debug: true` only.

## Register components

In `defineLocaless()`:

- **Keys** are the schema ids as written in Localess (`Hero`, `docArticle`), matched exactly.
- **Values** are Svelte components typed with `LocalessSchemaProps<T>` (`docs/components.md`).

Or let the Vite plugin find them in a folder and make the call: `localess({ componentsDir })` in `vite.config.ts`, and
`import 'virtual:localess'` in the layout (`docs/vite-plugin.md`). Its settings are fixed when you build; `defineLocaless()` can read them
when the server starts, as above.

## Generated types

```bash
npx @localess/cli login          # once: origin, space ID and a Management token
npx @localess/cli type generate  # writes .localess/localess.d.ts
```

One type per schema, to pass to `getContentBySlug<Page>()` and `LocalessSchemaProps<Page>`. With schemas defined in code, `InferContent`
from `@localess/schema` gives the same types.
