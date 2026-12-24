# Setup: `localess()`, `localessClient()` and tokens

## Install

```bash
npm install @localess/astro
```

Node.js 24 or later, Astro 6 or 7 (`astro@^6.0.0 || ^7.0.0`, a peer dependency). Works under Astro's static output and under server output
(`output: 'server'` with an adapter).

## Two calls: one renders, one fetches

|               | `localess()`                                                                  | `localessClient()`                                            |
| ------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Does          | sets which component renders which schema, live editing, and where assets are | returns a client that fetches content, links and translations |
| Takes a token | no                                                                            | yes                                                           |
| Call it       | in `integrations`, in `astro.config.mjs`                                      | once, in a file of its own that only the server loads         |
| Returns       | the Astro integration                                                         | the `LocalessClient`                                          |

Neither needs the other. Both need the space, so keep it in one file:

```typescript
// src/lib/space.ts
export const space = { origin: 'https://cms.example.com', spaceId: 'YOUR_SPACE_ID' }; // not secret
```

```js
// astro.config.mjs
import { defineConfig, envField } from 'astro/config';
import { localess } from '@localess/astro';
import { space } from './src/lib/space.ts';

export default defineConfig({
  env: {
    schema: { LOCALESS_API_TOKEN: envField.string({ context: 'server', access: 'secret' }) },
  },
  integrations: [localess({ ...space, componentsDir: 'src/components/localess' })],
});
```

```typescript
// src/lib/localess.ts
import { localessClient } from '@localess/astro';
import { LOCALESS_API_TOKEN } from 'astro:env/server';
import { space } from './space.ts';

export const client = localessClient({ ...space, token: LOCALESS_API_TOKEN });
```

No token is then in a file a visitor downloads, and live editing needs none: the Visual Editor sends the edits to the page.

## `localess()`

The integration sets up rendering. `localessIntegration` is the same function under another name.

| Option (`LocalessOptions`) | Default  | What it does                                                                                                                 |
| -------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `origin`                   | required | The Localess instance URL, with protocol                                                                                     |
| `spaceId`                  | required | The space ID. Not a secret                                                                                                   |
| `componentsDir`            | none     | The folder whose `.astro` files are registered as schema components; unset, no folder is read                                |
| `components`               | none     | Components registered by hand, by path relative to `componentsDir` (or the project root)                                     |
| `fallbackComponent`        | none     | Path, as in `components`, of the component a schema with no component renders, instead of a message; `false` renders nothing |
| `enableSync`               | `false`  | Visual Editor: reload after a save or publish                                                                                |
| `livePreview`              | `false`  | Visual Editor: show edits as they are typed; needs `output: 'server'`                                                        |
| `debug`                    | `false`  | Turns on the sync script's messages                                                                                          |

They are read when `astro dev` or a build starts, so changing one means building again. The registry options are in `docs/components.md`,
the sync options in `docs/visual-editor.md`. Without `origin` or `spaceId` it throws.

### `componentsDir`

Every `.astro` file under `componentsDir`, at any depth, is registered as the renderer of the schema its file name names
(`hero-section.astro` serves `HeroSection`). It has no default: point it at a folder that holds schema components only, such as
`'src/components/localess'`.

## `localessClient()`

Creates the client. Import it from your file wherever the server runs: frontmatter, `getStaticPaths`, endpoints, middleware and actions.

```astro
---
import { client } from '../lib/localess.ts';

const content = await client.getContentBySlug('home');
---
```

Create it once: its response cache belongs to it, and is shared between requests. Fetching with it: `docs/fetching.md`.

| Option (`LocalessClientOptions`) | Default        | What it does                                                                                |
| -------------------------------- | -------------- | ------------------------------------------------------------------------------------------- |
| `origin`, `spaceId`              | required       | As in `localess()`                                                                          |
| `token`                          | required       | A Public or a Preview token (below)                                                         |
| `version`                        | published      | `'draft'` fetches the latest drafts; needs a Preview token                                  |
| `cacheTTL`                       | `300`          | Seconds a response is cached; `false` turns the cache off                                   |
| `cache`                          | in memory      | Your own store, such as Redis: `get`, `set`, `has`                                          |
| `timeoutMs`                      | `15000`        | Time limit per request attempt, in milliseconds; `false` for none                           |
| `retry`                          | 3 attempts     | Retries of a failed request; `false` for none                                               |
| `fetch`, `fetchInit`             | global `fetch` | Your own `fetch`; the `cache` mode of every request, which turns the client's own cache off |
| `debug`                          | `false`        | Logs each request                                                                           |

### Tokens

Create tokens in Localess, in your space's Settings → Access Tokens.

| Token                | Reads                                   | Where to use it                                                |
| -------------------- | --------------------------------------- | -------------------------------------------------------------- |
| Public (`pub_…`)     | published content and translations only | anywhere, the browser included                                 |
| Preview (`prv_…`)    | drafts and published content            | on the server only: in the browser, every visitor reads drafts |
| Management (`mgt_…`) | nothing this SDK uses                   | `@localess/cli` only, never an app                             |

`localessClient()` throws for a Management token, a token without a prefix, `version: 'draft'` with a Public token, and a Preview token in a
browser. `localessTokenType(token)` and `localessTokenProblem(token, { version })` run the same check in code of your own.

- **Read it from `astro:env/server`.** The build fails when a `<script>` or a hydrated component (`client:*`) imports a file that imports
  it, so the token cannot reach a browser by mistake.
- **Under server output** the token is read when a page first needs it, and is not in the build. A missing one does not stop the server from
  starting. Set `LOCALESS_API_TOKEN` where the server runs: a built server reads no `.env` file by itself
  (`node --env-file=.env dist/server/entry.mjs` does).
- **Under static output** it is read while the site is built, from `.env` or the build's environment, and is in no output file.
- **Not `LOCALESS_TOKEN`:** `@localess/cli` reads that variable as its Management token, with `LOCALESS_SPACE` and `LOCALESS_ORIGIN`.

## Check the configuration

`astro dev` and a build print how `localess()` is configured:

```
[Localess] @localess/astro 5.0.0

  Origin          https://cms.example.com
  Space           your-space-id
  Components      12 from src/components/localess, 3 set by hand
  Fallback        message naming the schema (default)
  Visual Editor   enabled, edits show as they are typed
  Debug           disabled (default)
```

`localessClient()` prints its own part once, when the first page that fetches loads in `astro dev`; `debug: true` prints it in production
too:

```
[Localess] @localess/astro 5.0.0 client

  Origin    https://cms.example.com
  Space     your-space-id
  Token     Preview, can read drafts
  Version   draft
  Cache     5 minutes (default)
  Debug     disabled (default)
```

`(default)` marks what you did not set, and `⚠` a likely mistake, such as a `componentsDir` that does not exist. A token's type is shown,
never its value. `Visual Editor` says which option is on: `livePreview` (above) or `enableSync`, `enabled, the page reloads after a save`.

## Generated types

```bash
npx @localess/cli login          # once: origin, space ID and a Management token
npx @localess/cli type generate  # writes .localess/localess.d.ts
```

One type per schema, to pass to `getContentBySlug<Page>()` and `LocalessSchemaProps<Page>`. With schemas defined in code, `InferContent`
from `@localess/schema` gives the same types.
