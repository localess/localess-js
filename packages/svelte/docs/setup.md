# Setup

## Install

```bash
npm install @localess/svelte svelte
```

Node.js 24 or later, Svelte 5. ESM only. Works in SvelteKit and in a plain Svelte app.

## Tokens

Create tokens in the space's settings in Localess, under Tokens.

| Token                | Reads                               | Where it may go                                                                                           |
| -------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Public               | published content and translations  | the browser: `localessInit()`'s `token`                                                                   |
| Preview              | drafts as well (`version: 'draft'`) | server-only files (`+page.server.ts`, `+server.ts`, `src/lib/server/`), with their own `localessClient()` |
| Management (`mgt_…`) | nothing through this SDK            | `@localess/cli` only                                                                                      |

`localessInit()` runs in the root layout, which is bundled into the browser, so its token must be a Public token. In SvelteKit, read it from
`$env/static/public` (a `PUBLIC_` variable) and the server's from `$env/static/private`; SvelteKit refuses to bundle a private variable into
browser code.

`localessClient()`, and so `localessInit()`, throws when it is created with a token that does not belong where it runs: a Preview token in
the browser, a Management token or one from before Localess 5.0.0 anywhere, or a Public token with `version: 'draft'`.

Only for a deployment that is not public, such as an internal preview site behind a login or a VPN, `localessInit()` takes
`dangerouslyAllowPreviewTokenInBrowser: true`: a Preview token then runs in the browser, and the client logs a warning once. Every visitor
can still read the token and use it to read every draft of the space, so never set it on a public site.

Keep the app's tokens out of the `LOCALESS_TOKEN` variable: `@localess/cli` reads it, with `LOCALESS_SPACE` and `LOCALESS_ORIGIN`, as its
Management token. These docs use `PUBLIC_LOCALESS_TOKEN` for the browser and `LOCALESS_API_TOKEN` for the server.

## `localessInit()`

Call it once, at the top of the root layout's `<script>`, with the components that render your schemas:

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import { localessInit } from '@localess/svelte';
  import { PUBLIC_LOCALESS_ORIGIN, PUBLIC_LOCALESS_SPACE_ID, PUBLIC_LOCALESS_TOKEN } from '$env/static/public';
  import type { Snippet } from 'svelte';
  import Page from '#lib/components/localess/Page.svelte';
  import Hero from '#lib/components/localess/Hero.svelte';

  let { children }: { children: Snippet } = $props();

  localessInit({
    origin: PUBLIC_LOCALESS_ORIGIN,
    spaceId: PUBLIC_LOCALESS_SPACE_ID,
    token: PUBLIC_LOCALESS_TOKEN, // a Public token
    components: { Page, Hero },
    enableSync: false, // true on the deployment editors use: docs/visual-editor.md
  });
</script>

{@render children()}
```

`#lib` is SvelteKit 3's alias for `src/lib`, declared in `package.json` (`"imports": { "#lib/*": "./src/lib/*" }`). On SvelteKit 2, write
`$lib` instead.

- **Where:** synchronously, while a component initializes. It sets Svelte context, which `setContext` allows only then: not in `onMount`, an
  `$effect`, an event handler or a `+layout.ts`.
- **Both sides:** the layout runs on the server and in the browser, and `LocalessComponent` needs the registry on both. A server-rendered
  app calls it too, even when every fetch happens in `+page.server.ts`.
- **Returns** the `LocalessClient` it creates, which `getLocaless()` also returns below it.

### Options

Every `localessClient` option of `@localess/client` (`origin`, `spaceId`, `token`, `version`, `cacheTTL`, `fetchInit`, `timeoutMs`, `retry`,
`fetch`, `debug`, `cache`), plus the ones below (`LocalessSvelteInitOptions`).

| Option              | Type                        | What it does                                                                                                                             |
| ------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `components`        | `Record<string, Component>` | The registry: schema id to the component that renders it                                                                                 |
| `fallbackComponent` | `Component \| false`        | Rendered for a schema with no component, instead of the "No component for schema …" message; `false` renders nothing and logs no warning |
| `enableSync`        | `boolean`                   | Load the Visual Editor sync script, in the browser inside an iframe (`docs/visual-editor.md`)                                            |

`debug: true` logs requests and turns on the sync script's own messages.

## Check the configuration

In development, `localessInit()` prints how it is configured, with `(default)` on what you did not set and `⚠` on a likely mistake, such as
no component registered:

```
[Localess] @localess/svelte 5.0.0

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

It prints once where the layout runs: as a collapsed group in the browser's console, and in the terminal on a server. It shows the token's
type, never its value. In production it prints with `debug: true` only.

## Register components

- **Keys** are the schema ids as written in Localess (`Hero`, `docArticle`), matched exactly.
- **Values** are Svelte components typed with `LocalessSchemaProps<T>` (`docs/components.md`).
- **There is no Vite plugin** that finds them in a folder, as `@localess/react` and `@localess/vue` have: a virtual module's code runs
  before the layout initializes, so it could not call `localessInit()`, which needs that moment. List the components in the layout.

## `getLocaless()`

Returns the client `localessInit()` created, from Svelte context. Call it while a component initializes, anywhere below the layout; it
throws elsewhere, and when `localessInit()` has not run. Fetching with it: `docs/fetching.md`.

## Generated types

```bash
npx @localess/cli login          # once: origin, space ID and a Management token
npx @localess/cli type generate  # writes .localess/localess.d.ts
```

One type per schema, to pass to `getContentBySlug<Page>()` and `LocalessSchemaProps<Page>`. With schemas defined in code, `InferContent`
from `@localess/schema` gives the same types.
