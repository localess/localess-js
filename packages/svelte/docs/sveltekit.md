# SvelteKit

| Mode                                   | How                                                          | Who fetches, and when    | The token                              | Fetch in                                              |
| -------------------------------------- | ------------------------------------------------------------ | ------------------------ | -------------------------------------- | ----------------------------------------------------- |
| [SSR](#ssr-pages-rendered-on-a-server) | the default                                                  | the server, on a request | on the server only                     | `+page.server.ts`, with a client in `src/lib/server/` |
| [SSG](#ssg-prerendered-pages)          | `prerender = true` and `entries`, `@sveltejs/adapter-static` | the build                | in the build only                      | the same `+page.server.ts`                            |
| [SPA](#spa-rendered-in-the-browser)    | `ssr = false`, `@sveltejs/adapter-static` with a `fallback`  | the browser              | in the browser, so only a Public token | `+page.ts`, with a client in `src/lib/`               |

The examples are for SvelteKit 3; [setup.md](setup.md#the-environment-variables) says what differs on SvelteKit 2. The type `Page` comes
from `@localess/cli` ([setup.md](setup.md#generated-types)).

## Set up rendering, in every mode

The Vite plugin registers the components of a folder and calls `defineLocaless()`, on the server and in the browser. It takes no token.

```typescript
// vite.config.ts
import { localess } from '@localess/svelte/vite';
import adapter from '@sveltejs/adapter-node'; // or the adapter of your host
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Vite does not put .env values into process.env while it loads this file.
  const env = loadEnv(mode, '.', 'LOCALESS_');
  return {
    plugins: [
      localess({
        origin: env.LOCALESS_ORIGIN,
        spaceId: env.LOCALESS_SPACE_ID,
        enableSync: env.LOCALESS_PREVIEW === 'true', // only in the build for the deployment editors use
        componentsDir: 'src/lib/components/localess', // hero-banner.svelte serves the schema HeroBanner
      }),
      sveltekit({ adapter: adapter() }),
    ],
  };
});
```

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import 'virtual:localess';
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

{@render children()}
```

```typescript
// src/app.d.ts
/// <reference types="@localess/svelte/vite/virtual-modules" />
```

`#lib` in the examples is SvelteKit 3's alias for `src/lib`, declared in `package.json`: `"imports": { "#lib/*": "./src/lib/*" }`. The
plugin's options, and calling `defineLocaless()` in the layout instead, so one build serves the public site and the preview:
[vite-plugin.md](vite-plugin.md). A schema component: [components.md](components.md).

The page is the same in every mode. It renders what `load` returned:

```svelte
<!-- src/routes/[...slug]/+page.svelte -->
<script lang="ts">
  import { LocalessDocument } from '@localess/svelte';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<LocalessDocument document={data.content} />
```

`[...slug]` also matches `/`, with an empty `slug`, so do not add a `src/routes/+page.svelte`.

## SSR: pages rendered on a server

SvelteKit reads the variables you declare. The token has no `public: true`, so SvelteKit refuses to bundle it for the browser:

```typescript
// src/env.ts
import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  LOCALESS_ORIGIN: { public: true },
  LOCALESS_SPACE_ID: { public: true },
  LOCALESS_PREVIEW: { public: true, schema: value => value === 'true' },
  LOCALESS_API_TOKEN: {}, // private
});
```

**The build needs these variables too**, from `.env` or its environment: SvelteKit checks them, and stops when one is missing. The server
reads them again when it starts, so a build without the real token can have a placeholder, such as `LOCALESS_API_TOKEN=pub_build`. It reads
them from its environment only: a server built with `adapter-node` loads no `.env` file by itself (`node --env-file=.env build` does).

The client is in `src/lib/server/`, which SvelteKit never bundles for the browser either. Create it once: its cache is shared between
requests.

```typescript
// src/lib/server/localess.ts
import { localessClient } from '@localess/svelte';
import { LOCALESS_API_TOKEN } from '$app/env/private';
import { LOCALESS_ORIGIN, LOCALESS_PREVIEW, LOCALESS_SPACE_ID } from '$app/env/public';

export const client = localessClient({
  origin: LOCALESS_ORIGIN,
  spaceId: LOCALESS_SPACE_ID,
  token: LOCALESS_API_TOKEN, // a Preview token on the preview deployment
  version: LOCALESS_PREVIEW ? 'draft' : undefined,
  cacheTTL: LOCALESS_PREVIEW ? false : 300,
});
```

This file reads `LOCALESS_PREVIEW` when the server starts, and the Vite plugin above read it when you built. For the preview deployment, set
it for both: with only the server's, the page shows drafts but does not react to the editor, and nothing warns about it. To have one build
for both deployments, call `defineLocaless()` in the layout instead of using the plugin ([vite-plugin.md](vite-plugin.md)).

Fetch in the `load` function of `+page.server.ts`. It runs on the server for the first request and for every navigation after it: SvelteKit
fetches its result from your server, so the visitor's browser never asks Localess.

```typescript
// src/routes/[...slug]/+page.server.ts
import { LocalessApiError } from '@localess/svelte';
import { error } from '@sveltejs/kit';
import { client } from '#lib/server/localess.js';
import type { Page } from '../../../.localess/localess';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
  const slug = params.slug || 'home';
  try {
    return { content: await client.getContentBySlug<Page>(slug, { locale: 'en', resolveLink: true }) };
  } catch (err) {
    if (err instanceof LocalessApiError && err.status === 404) error(404, `No page at "${slug}"`);
    throw err;
  }
};
```

`error(404)` renders your `src/routes/+error.svelte`. SvelteKit sends `data` with the page, so the browser hydrates without fetching.
Locales in the URL: [fetching.md](fetching.md). The deployment editors open: [visual-editor.md](visual-editor.md).

## SSG: prerendered pages

Keep `src/env.ts`, the server client and the page of [SSR](#ssr-pages-rendered-on-a-server). The build runs `load` once per page and saves
the result next to it, also for the navigations in the browser. The token is read by the build only, which needs the real one, and is in no
file of the site.

Add `prerender` and `entries` to the file that fetches. `entries` lists every document, so pages no link points to are built too, and `/`
itself, which SvelteKit does not add for a `[...slug]` route:

```typescript
// src/routes/[...slug]/+page.server.ts (below the SSR code)
import type { EntryGenerator } from './$types';

export const prerender = true;

export const entries: EntryGenerator = async () => {
  const links = await client.getLinks({ kind: 'document' });
  return [{ slug: '' }, ...Object.values(links).map(link => ({ slug: link.fullSlug }))]; // { slug: '' } is `/`
};
```

In `vite.config.ts`, take `adapter` from `@sveltejs/adapter-static` and turn link crawling off:

```typescript
sveltekit({ adapter: adapter(), prerender: { crawl: false } }); // on SvelteKit 2, `kit.prerender.crawl` in svelte.config.js
```

**Why `crawl: false`:** by default SvelteKit also follows every link on the pages, and one that answers `404` fails the build. Editors can
cause that: `findLink` returns `/not-found` for a document that was deleted or is not published, and a folder has a path but no page.
`entries` lists every document already, and SvelteKit adds the routes without parameters itself.

Keep `/home` in the list, next to `/`: `findLink` returns it for a link to the home document. With the locale in the URL, list every page
once per locale, and each locale's own home page: `de`, `de/home`, `de/blog/a`. The client does not list a space's locales: keep that list
in your app.

**A page for every other address:** give the adapter `fallback: '404.html'`. Most static hosts answer an unknown address with that file, and
it renders your `src/routes/+error.svelte`:

```typescript
sveltekit({ adapter: adapter({ fallback: '404.html' }), prerender: { crawl: false } });
```

### Live editing on a static site

It works: the browser applies the edits, with no server. Build the site twice:

- **The public site:** without `LOCALESS_PREVIEW`, so with published content and no sync. Its pages hold what the build fetched, so never
  build it with `version: 'draft'`.
- **A preview site for editors**, which the Visual Editor opens: build it with `LOCALESS_PREVIEW=true` and a Preview token, for drafts and
  sync. Anyone who can open it can read those drafts, so do not make it public.

A static site is fixed at build time: outside the editor, the preview shows the drafts of its last build, and a document created since then
has no page. Rebuild it when content changes, or run the preview deployment on a server instead.

**Rebuild on publish:** in Localess, in your space's Developers → Webhooks, add a webhook with your host's build hook as its URL and the
events `content.published`, `content.unpublished` and `translation.published`. `content.changed` also tells you of a deleted or moved page,
but comes with every saved draft too.

## SPA: rendered in the browser

No page is rendered ahead of time: the host answers every path with one empty page, and the browser fetches. Its client's token is a Public
token, which is in what every visitor downloads. `localessClient()` throws for a Preview token there.

```typescript
// src/routes/+layout.ts
export const ssr = false;
```

In `vite.config.ts`, take `adapter` from `@sveltejs/adapter-static` and give it a fallback page:

```typescript
sveltekit({ adapter: adapter({ fallback: '200.html' }) }); // the host answers every path it has no file for with 200.html
```

```typescript
// src/env.ts
import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  LOCALESS_ORIGIN: { public: true },
  LOCALESS_SPACE_ID: { public: true },
  LOCALESS_PUBLIC_TOKEN: { public: true }, // a Public token: every visitor can read it
});
```

```typescript
// src/lib/localess.ts
import { localessClient } from '@localess/svelte';
import { LOCALESS_ORIGIN, LOCALESS_PUBLIC_TOKEN, LOCALESS_SPACE_ID } from '$app/env/public';

export const client = localessClient({ origin: LOCALESS_ORIGIN, spaceId: LOCALESS_SPACE_ID, token: LOCALESS_PUBLIC_TOKEN });
```

Fetch in `+page.ts`, not `+page.server.ts`, which would need a server:

```typescript
// src/routes/[...slug]/+page.ts
import { LocalessApiError } from '@localess/svelte';
import { error } from '@sveltejs/kit';
import { client } from '#lib/localess.js';
import type { Page } from '../../../.localess/localess';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params }) => {
  const slug = params.slug || 'home';
  try {
    return { content: await client.getContentBySlug<Page>(slug, { locale: 'en', resolveLink: true }) };
  } catch (err) {
    if (err instanceof LocalessApiError && err.status === 404) error(404, `No page at "${slug}"`);
    throw err;
  }
};
```

`error(404)`, and any other error, renders `src/routes/+error.svelte`. The previous page stays until the next one is there.

A Public token reads published content only. What that means for the page an editor opens: [visual-editor.md](visual-editor.md#drafts).
