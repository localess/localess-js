# Setup

## Install

```bash
npm install @localess/astro
```

Node.js 24 or later, Astro 6 or 7 (`astro@^6.0.0 || ^7.0.0`, a peer dependency). Works under Astro's static output and under server output
(`output: 'server'` with an adapter).

## Tokens

Create tokens in the space's settings in Localess, under Tokens.

| Token                | Reads                               | Use it for                                       |
| -------------------- | ----------------------------------- | ------------------------------------------------ |
| Public               | published content and translations  | a production site                                |
| Preview              | drafts as well (`version: 'draft'`) | the deployment editors open in the Visual Editor |
| Management (`mgt_…`) | nothing through this SDK            | `@localess/cli` only                             |

The integration keeps the token on the server, whichever kind it is. It builds the client in a module that Astro runs only while rendering
on the server (the `page-ssr` stage), never in a browser script, and the token is not in the options `.astro` files and the middleware read.
Only `origin` and `spaceId` reach the browser, for the Visual Editor.

- **The token is built in.** The options are written into the build as a literal, so under server output the token is in the server bundle
  (`dist/server/`), and changing it means building again. Under static output, with no page rendered on demand, it is read at build time
  only and is in no output file.
- **Never pass the token to browser code** yourself, such as a `<script>` or a client-side framework component: `@localess/astro` has no
  client for the browser.

`localess()` throws for a Management token, a token without a prefix, and `version: 'draft'` with a Public token, which reads published
content only.

Keep the app's token out of the `LOCALESS_TOKEN` variable: `@localess/cli` reads it, with `LOCALESS_SPACE` and `LOCALESS_ORIGIN`, as its
Management token. These docs use `LOCALESS_API_TOKEN`.

## `localess()`

Add the integration to `astro.config.mjs`. Astro reads the config before it loads `.env` files, so load them with Vite's `loadEnv` (with
pnpm, add `vite` to your dev dependencies first):

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import { localess } from '@localess/astro';

const env = loadEnv(process.env.NODE_ENV, process.cwd(), '');
const preview = env.LOCALESS_PREVIEW === 'true'; // set only on the deployment editors use

export default defineConfig({
  integrations: [
    localess({
      origin: env.LOCALESS_ORIGIN,
      spaceId: env.LOCALESS_SPACE_ID,
      token: env.LOCALESS_API_TOKEN, // a Preview token where preview is true, a Public token elsewhere
      version: preview ? 'draft' : undefined,
      componentsDir: 'src/components/localess',
      enableSync: preview, // docs/visual-editor.md
    }),
  ],
});
```

`localessIntegration` is the same function under another name.

### Options

`localess()` takes `LocalessOptions`: the `localessClient` options of `@localess/client`, without `fetch` and `cache`, plus the Astro ones.

| Option              | Type                            | Default    | What it does                                                                                                                 |
| ------------------- | ------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `origin`            | `string`                        | required   | The Localess instance URL, with protocol                                                                                     |
| `spaceId`           | `string`                        | required   | The space ID. Not a secret                                                                                                   |
| `token`             | `string`                        | required   | The API token, kept on the server (above)                                                                                    |
| `version`           | `'draft'`                       | published  | Fetch the latest drafts; needs a Preview token                                                                               |
| `debug`             | `boolean`                       | `false`    | Log requests; also turns on the sync script's messages                                                                       |
| `cacheTTL`          | `number \| false`               | `300`      | Seconds a response is cached; `false` turns the cache off                                                                    |
| `timeoutMs`         | `number \| false`               | `15000`    | Time limit per request attempt, in milliseconds                                                                              |
| `retry`             | `LocalessRetryOptions \| false` | 3 attempts | Retries of a failed request                                                                                                  |
| `fetchInit`         | `LocalessFetchInit`             |            | `fetch`'s `cache` mode (or Next.js `next`) for every request; setting it turns the client's own cache off                    |
| `componentsDir`     | `string`                        | none       | The folder whose `.astro` files are registered as schema components; unset, no folder is read                                |
| `components`        | `Record<string, string>`        |            | Components registered by hand, by path relative to `componentsDir` (or the project root)                                     |
| `fallbackComponent` | `string \| false`               |            | Path, as in `components`, of the component a schema with no component renders, instead of a message; `false` renders nothing |
| `enableSync`        | `boolean`                       | `false`    | Visual Editor: reload after a save or publish                                                                                |
| `livePreview`       | `boolean`                       | `false`    | Visual Editor: show edits as they are typed; needs `output: 'server'`                                                        |

Every option is written into the build with `JSON.stringify`, so each value must survive it: no functions, no class instances. That is why
`fetch` and `cache` are not accepted. The registry options are in `docs/components.md`, the sync options in `docs/visual-editor.md`.

### Check the configuration

When `astro dev` or a build starts, the integration prints how it is configured in the terminal, so a build log shows which token type and
fallback a deployment used:

```
[Localess] @localess/astro 5.0.0

  Origin          https://my-localess.web.app
  Space           your-space-id
  Token           Preview, can read drafts
  Version         draft
  Components      12 from src/components/localess, 3 set by hand
  Fallback        message naming the schema (default)
  Visual Editor   enabled, edits show as they are typed
  Cache           5 minutes (default)
  Debug           disabled (default)
```

`(default)` marks what you did not set, and `⚠` a likely mistake, such as a `componentsDir` that does not exist. A token's type is shown,
never its value. `Visual Editor` says which option is on: `livePreview` (above) or `enableSync`, `enabled, the page reloads after a save`.
The browser's console does not get the message.

### `componentsDir`

Every `.astro` file under `componentsDir`, at any depth, is registered as the renderer of the schema its file name names
(`hero-section.astro` serves `HeroSection`). It has no default: point it at a folder that holds schema components only, such as
`'src/components/localess'`.

## `getLocalessClient()`

Returns the `LocalessClient` that `localess()` built, in frontmatter, endpoints, middleware and `getStaticPaths`. It throws when the
integration is not in `astro.config.mjs`. It exists on the server only.

```astro
---
import { getLocalessClient } from '@localess/astro';

const content = await getLocalessClient().getContentBySlug('home');
---
```

It is one client for the whole server, so its response cache is shared between requests. Fetching with it: `docs/fetching.md`.
`localessClient` is re-exported too, for the integration's generated code: do not call it in the app, or the token reaches a second place.

## Generated types

```bash
npx @localess/cli login          # once: origin, space ID and a Management token
npx @localess/cli type generate  # writes .localess/localess.d.ts
```

One type per schema, to pass to `getContentBySlug<Page>()` and `LocalessSchemaProps<Page>`. With schemas defined in code, `InferContent`
from `@localess/schema` gives the same types.
