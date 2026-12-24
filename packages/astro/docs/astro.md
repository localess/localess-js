# Astro

| Mode                                   | `astro.config.mjs`                  | Who fetches, and when    | The token          | Fetch in                                        |
| -------------------------------------- | ----------------------------------- | ------------------------ | ------------------ | ----------------------------------------------- |
| [SSR](#ssr-pages-rendered-on-a-server) | `output: 'server'`, with an adapter | the server, on a request | on the server only | the page's frontmatter                          |
| [SSG](#ssg-prerendered-pages)          | the default                         | the build                | in the build only  | the page's frontmatter, with `getStaticPaths()` |
| [SPA](#spa-astro-has-none)             | Astro has none                      |                          |                    |                                                 |

The token is never in the browser. The type `Page` comes from `@localess/cli` ([setup.md](setup.md#generated-types)).

## Set up rendering and fetching, in both modes

`localess()` registers the components of a folder and takes no token. `localessClient()` fetches. Both need the space:

```typescript
// src/lib/space.ts
export const space = { origin: 'https://cms.example.com', spaceId: 'YOUR_SPACE_ID' }; // not secret
```

```typescript
// src/lib/localess.ts
import { localessClient } from '@localess/astro';
import { LOCALESS_API_TOKEN } from 'astro:env/server';
import { space } from './space.ts';

export const client = localessClient({ ...space, token: LOCALESS_API_TOKEN });
```

`astro:env/server` keeps the token out of the browser: the build fails when a `<script>` or a hydrated component (`client:*`) imports a file
that imports it. A schema component: [components.md](components.md).

## SSR: pages rendered on a server

```js
// astro.config.mjs
import node from '@astrojs/node'; // or the adapter of your host
import { defineConfig, envField } from 'astro/config';
import { localess } from '@localess/astro';
import { space } from './src/lib/space.ts';

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  env: {
    schema: { LOCALESS_API_TOKEN: envField.string({ context: 'server', access: 'secret' }) },
  },
  integrations: [localess({ ...space, componentsDir: 'src/components/localess' })],
});
```

Add the adapter with `npx astro add node`, or that of your host.

The token is not in the build. The server reads it from its environment, and a built server reads no `.env` file by itself
(`node --env-file=.env dist/server/entry.mjs` does). **A missing or wrong token does not stop the server from starting:** the first page
that fetches fails, and the log says why. So open a page after each deployment.

```astro
---
// src/pages/[...slug].astro
import { LocalessApiError, type Content } from '@localess/astro';
import LocalessDocument from '@localess/astro/LocalessDocument.astro';
import Layout from '../layouts/Layout.astro';
import { client } from '../lib/localess.ts';
import type { Page } from '../../.localess/localess';

const slug = Astro.params.slug ?? 'home';

let content: Content<Page>;
try {
  content = await client.getContentBySlug<Page>(slug, { locale: 'en', resolveLink: true });
} catch (error) {
  if (error instanceof LocalessApiError && error.status === 404) {
    Astro.response.status = 404;
    return Astro.rewrite('/404');
  }
  throw error;
}
---

<Layout>
  <LocalessDocument document={content} />
</Layout>
```

`Layout.astro` is your own layout, with a `<slot />`. `Astro.rewrite('/404')` renders your `src/pages/404.astro` at the requested URL.
Rethrow every other error: a timeout or a `500` is not a missing page.

The deployment editors open, with drafts, and edits that show as they are typed: [visual-editor.md](visual-editor.md#a-preview-deployment).

**Something a visitor's browser asks for later**, such as a search: answer it from an endpoint, `src/pages/api/search.json.ts`, which
imports the same `client`. The token stays on the server.

## SSG: prerendered pages

The same files, without `output` and `adapter`:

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

The token is read while the site is built, from `.env` or the build's environment, and is in no output file.

List the pages in `getStaticPaths`. `getLinks()` returns every document and folder; keep the documents:

```astro
---
// src/pages/[...slug].astro
import type { Content } from '@localess/astro';
import LocalessDocument from '@localess/astro/LocalessDocument.astro';
import Layout from '../layouts/Layout.astro';
import { client } from '../lib/localess.ts';
import type { Page } from '../../.localess/localess';

export async function getStaticPaths() {
  const links = await client.getLinks({ kind: 'document' });
  return [
    { params: { slug: undefined }, props: { slug: 'home' } }, // `/`
    ...Object.values(links).map(link => ({ params: { slug: link.fullSlug }, props: { slug: link.fullSlug } })),
  ];
}

const { slug } = Astro.props as { slug: string };
const content: Content<Page> = await client.getContentBySlug<Page>(slug, { locale: 'en', resolveLink: true });
---

<Layout>
  <LocalessDocument document={content} />
</Layout>
```

- The home document is built twice, at `/` and at `/home`: `findLink` returns `/home` for a link to it.
- With the locale in the URL, list every page once per locale, and each locale's own home page: `/de`, `/de/home`, `/de/blog/a`. The client
  does not list a space's locales: keep that list in your app. In `src/pages/[locale]/[...slug].astro`:

  ```typescript
  export async function getStaticPaths() {
    const links = await client.getLinks({ kind: 'document' });
    const slugs = Object.values(links).map(link => link.fullSlug);
    return ['en', 'de'].flatMap(locale => [
      { params: { locale, slug: undefined }, props: { slug: 'home' } }, // `/de`
      ...slugs.map(slug => ({ params: { locale, slug }, props: { slug } })),
    ]);
  }
  // then fetch with { locale: Astro.params.locale, resolveLink: true }
  ```

- An address that was not built gets your `src/pages/404.astro`, which Astro writes as `404.html`: most static hosts look for that name.
- A fetch that fails stops the build, which is what you want: a page is never built half empty.
- New or changed content shows after the next build. **Rebuild on publish:** in Localess, in your space's Developers → Webhooks, add a
  webhook with your host's build hook as its URL and the events `content.published`, `content.unpublished` and `translation.published`.
  `content.changed` also tells you of a deleted or moved page, but comes with every saved draft too.
- `getLinks()` lists the published documents; with `version: 'draft'` (a Preview token), every document, published or not.
  `parentSlug: 'blog'` keeps what lies under one slug, and `excludeChildren: true` only its direct children, not deeper levels.

**One site can mix both modes:** under `output: 'server'`, a page with `export const prerender = true` is built ahead of time, and under the
default output, one with `export const prerender = false` is rendered on request (it needs an adapter).

**In the Visual Editor**, a static site gives click-to-select only, and shows new content after the next build. For edits that show as they
are typed, make the deployment editors open an [SSR](#ssr-pages-rendered-on-a-server) one: [visual-editor.md](visual-editor.md#two-modes).

## SPA: Astro has none

Astro renders every page on a server or in the build, and `LocalessDocument` is an `.astro` component, which does not run in the browser. An
island (`client:*`) gets its content as props from the page, or asks an endpoint of your own: never give it a Localess client.

For an app that renders only in the browser, use its framework with Vite: `@localess/react`, `@localess/vue`, `@localess/svelte` or
`@localess/angular`, each with an SPA example in its docs.
