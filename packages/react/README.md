<br/>
<br/>
<img src="https://raw.githubusercontent.com/localess/localess/main/docs/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# Localess React SDK

`@localess/react` is the official React integration for the [Localess](https://localess.app) headless CMS. It renders Localess content with
your own React components, makes it editable live in the Localess Visual Editor, and renders rich text and assets. It works with Next.js
(App Router and static export), TanStack Start, React Router v7 and v8, Remix Vite and client-rendered React apps.

This page is an overview. The full reference is in [`docs/`](./docs), which also ships inside the package (see
[AI coding agents](#ai-coding-agents)).

## Tokens

Localess issues three kinds of token, in the space settings. Which one goes where is the rule that matters most:

| Token                | Reads                                   | Where to use it                                                |
| -------------------- | --------------------------------------- | -------------------------------------------------------------- |
| Public (`pub_…`)     | published content and translations only | anywhere, the browser included                                 |
| Preview (`prv_…`)    | drafts and published content            | on the server only: in the browser, every visitor reads drafts |
| Management (`mgt_…`) | nothing this SDK uses                   | `@localess/cli` only, never an app                             |

Only `localessClient()`, which fetches, takes a token. `defineLocaless()`, which registers your components and turns on live editing, takes
none, and neither does the Vite plugin. So an app that fetches on the server (Server Components, loaders, server functions) ships no token
to the browser. A browser-only app fetches there, with a Public token: `localessClient()` throws for a Preview token in a browser. The
deployment editors open in the Visual Editor needs a Preview token with `version: 'draft'` to show unpublished changes. Details:
[docs/setup.md](./docs/setup.md#the-token).

## Requirements

- Node.js >= 24.0.0
- React 17, 18 or 19
- Optional: Next.js 13 to 16 (for `@localess/react/rsc` live editing), Vite 5 to 8 (for `@localess/react/vite`)

Upgrading from 4.x? Follow the [upgrade guide](https://github.com/localess/localess-js/blob/main/UPGRADING.md).

## Installation

```bash
npm install @localess/react
```

## Choose the entry point

| You are writing                                                      | Import from                                                      |
| -------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Next.js App Router: Server Components, and `'use client'` files      | `@localess/react/rsc`                                            |
| A client-rendered app, or a `'use client'` file outside App Router   | `@localess/react`                                                |
| Server rendering without live editing                                | `@localess/react/ssr`                                            |
| Next.js `output: 'export'` with live editing (never `/rsc`)          | `/ssr` in the page, `@localess/react` in its `'use client'` file |
| `vite.config.ts` of TanStack Start, React Router v7/v8 or Remix Vite | `@localess/react/vite`                                           |

The default entry point's `LocalessDocument` calls React hooks: render it from a `'use client'` file. Details:
[docs/entry-points.md](./docs/entry-points.md).

## Quick start: Next.js App Router

Run the same code as two deployments: production, and a preview deployment that editors open in the Visual Editor. Switch on a variable of
your own; `NODE_ENV` is `production` on both.

In a new Next.js 16 app, first remove `cacheComponents` and `partialPrefetching` from `next.config.ts`: with them the build stops at these
pages ([why](./docs/nextjs.md)).

```tsx
// lib/localess.ts: imported by the layout, and by whatever fetches
import 'server-only'; // the build fails if a Client Component imports this file
import { defineLocaless, localessClient } from '@localess/react/rsc';
import { Footer, HeroSection, Page } from '@/components/localess';

const preview = process.env.LOCALESS_PREVIEW === 'true';
const space = { origin: process.env.LOCALESS_ORIGIN!, spaceId: process.env.LOCALESS_SPACE_ID! };

// Fetches the content, on the server.
export const client = localessClient({
  ...space,
  token: process.env.LOCALESS_API_TOKEN!, // a Preview token on the preview deployment, a Public token on production
  version: preview ? 'draft' : undefined,
  fetchInit: preview ? { cache: 'no-store' } : { next: { revalidate: 3600 } }, // cached by Next.js, for up to an hour
});

// Sets up rendering. It takes no token.
defineLocaless({
  ...space,
  enableSync: preview,
  components: { Page, HeroSection, Footer }, // keys = schema ids
});
```

```tsx
// app/layout.tsx (Server Component)
import '@/lib/localess';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>{children}</body>
    </html>
  );
}
```

```tsx
// app/[[...path]]/page.tsx (Server Component): every CMS page, /en, /de/about, /en/blog/my-post
import { notFound } from 'next/navigation';
import { LocalessApiError, LocalessDocument } from '@localess/react/rsc';
import { client } from '@/lib/localess';
import { resolveLocaleAndSlug } from '@/lib/route';
import type { Page } from '../../.localess/localess';

export default async function CmsPage({ params }: { params: Promise<{ path?: string[] }> }) {
  const { locale, slug } = resolveLocaleAndSlug((await params).path);
  try {
    const content = await client.getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true });
    return <LocalessDocument document={content} />;
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) notFound();
    throw error; // a token or network problem is not a missing page
  }
}
```

`/rsc`'s `LocalessDocument` is a Server Component: on the preview deployment, live edits reach it through a Server Action, so nothing is
registered in the browser. It needs a running server. Caching, revalidating after a publish, `output: 'export'` and a browser-only app:
[docs/nextjs.md](./docs/nextjs.md). How live editing works, and its security checks: [docs/visual-editor.md](./docs/visual-editor.md).

## Quick start: TanStack Start, React Router, Remix Vite

The Vite plugin registers the components in a folder and generates one `defineLocaless()` call for the server and the browser. It takes no
token.

```ts
// vite.config.ts
import { defineConfig, loadEnv } from 'vite';
import { localess } from '@localess/react/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      localess({
        origin: env.LOCALESS_ORIGIN,
        spaceId: env.LOCALESS_SPACE_ID,
        enableSync: env.LOCALESS_PREVIEW === 'true',
        componentsDir: 'src/components/localess', // hero-banner.tsx or HeroBanner.tsx serves schema 'HeroBanner'
      }),
      // then your framework's plugin
    ],
  };
});
```

Import `'virtual:localess'` once in the root route (`src/routes/__root.tsx` in TanStack Start, `app/root.tsx` in React Router).

Fetch with a client in a server-only file; both frameworks keep a `*.server.ts` file out of the browser:

```ts
// localess.server.ts
import { localessClient } from '@localess/react/ssr';

export const client = localessClient({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!,
});
```

Call it in a React Router loader, or in a TanStack Start server function (`createServerFn`), and render the result with `LocalessDocument`.
The complete setup and routes, with a server, prerendered and in SPA mode: [docs/react-router.md](./docs/react-router.md) and
[docs/tanstack-start.md](./docs/tanstack-start.md).

## Quick start: a client-rendered app

Everything runs in the browser, so the client's token is a Public token.

```ts
// localess.ts
import { localessClient } from '@localess/react';

export const space = { origin: import.meta.env.VITE_LOCALESS_ORIGIN, spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID };

export const client = localessClient({ ...space, token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN });
```

```tsx
// main.tsx
import { defineLocaless } from '@localess/react';
import { Footer } from './components/footer';
import HeroSection from './components/hero-section';
import { Page } from './components/page';
import { space } from './localess';

defineLocaless({
  ...space,
  enableSync: import.meta.env.VITE_LOCALESS_PREVIEW === 'true',
  components: { Page, HeroSection, Footer },
});
```

Fetch with your router or your data library; `LocalessDocument` renders the document and applies live edits to it. With React Router:

```tsx
// content-page.tsx, registered as { path: '*', loader: contentLoader, element: <ContentPage />, errorElement: <ContentError /> }
import { LocalessDocument } from '@localess/react';
import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { client } from './localess';

export function contentLoader({ params }: LoaderFunctionArgs) {
  return client.getContentBySlug(params['*'] || 'home', { locale: 'en', resolveLink: true });
}

export function ContentPage() {
  return <LocalessDocument document={useLoaderData<typeof contentLoader>()} />;
}
```

The error element, and the same with TanStack Query, SWR or a plain `useEffect`: [docs/vite.md](./docs/vite.md).

## Writing a schema component

`LocalessComponent` looks up `data._schema` in the registry and renders the matching component with `LocalessSchemaProps`. Mark the block
and its fields for the Visual Editor, and pass `links`, `references`, `assets` and `locale` down to nested blocks:

```tsx
import { findLink, LocalessComponent, LocalessRichText, localessEditable, localessEditableField, resolveAsset } from '@localess/react';
import type { LocalessSchemaProps } from '@localess/react';
import type { HeroSection as HeroSectionData } from '../.localess/localess';

export default function HeroSection({ data, links, references, assets, locale }: LocalessSchemaProps<HeroSectionData>) {
  return (
    <section {...localessEditable(data)}>
      <h1 {...localessEditableField<HeroSectionData>('title')}>{data.title}</h1>
      <LocalessRichText content={data.body} />
      {data.image?.uri && <img src={resolveAsset(data.image, { w: 1200, f: 'webp' })} alt={data.imageAlt} />}
      {data.cta && <a href={findLink(links, data.cta)}>{data.ctaLabel}</a>}
      {data.cards?.map(card => (
        <LocalessComponent key={card._id} data={card} links={links} references={references} assets={assets} locale={locale} />
      ))}
    </section>
  );
}
```

- **Links:** `findLink` returns `'/' + the document's full slug`, or `'/not-found'` when the content was fetched without
  `resolveLink: true`. The path has no locale prefix; in a locale-prefixed app, add it to document links only. See
  [docs/content-helpers.md](./docs/content-helpers.md#links-findlinklinks-link).
- **Assets:** build URLs with `resolveAsset` (a resized or converted rendition), `resolveAssetOriginal` (the uploaded file) or
  `resolveAssetDownload` (as an attachment). The `download` and `f: 'original'` parameters were removed; the API rejects them.
- **Rich text:** `LocalessRichText` renders a rich text field with no TipTap at runtime; add classes with `attributes`, replace any element
  with `components`.

More: [docs/components.md](./docs/components.md) and [docs/content-helpers.md](./docs/content-helpers.md).

## Generated types

```bash
npx @localess/cli login          # once: origin, space ID and a Management token
npx @localess/cli type generate  # writes .localess/localess.d.ts
```

Each schema becomes a type named after its id (`HeroSection`). Import the schema types from the generated file, and `Content`,
`LocalessSchemaProps` and the other SDK types from `@localess/react`.

## Documentation

Start with your framework's file. Each describes the three kinds of app, SSR, SSG and SPA: where to fetch, which token, and a complete
example.

| File                                          | Covers                                                                                                                     |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| [nextjs.md](./docs/nextjs.md)                 | Next.js: Server Components with caching and revalidating, a static export with or without live editing, a browser-only app |
| [react-router.md](./docs/react-router.md)     | React Router in framework mode and Remix Vite: server rendering, prerendering, SPA mode                                    |
| [tanstack-start.md](./docs/tanstack-start.md) | TanStack Start: server functions, prerendering, SPA mode                                                                   |
| [vite.md](./docs/vite.md)                     | A browser-only app with Vite: a router loader, TanStack Query or SWR, `useEffect`                                          |

Shared by all of them:

| File                                            | Covers                                                                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [setup.md](./docs/setup.md)                     | `defineLocaless()` and `localessClient()`, tokens, the component registry, generated types, fetch options, routing |
| [entry-points.md](./docs/entry-points.md)       | Which import path, and what `/ssr` and `/rsc` include and leave out                                                |
| [components.md](./docs/components.md)           | `LocalessComponent`, `LocalessDocument`, schema components, editor attributes                                      |
| [content-helpers.md](./docs/content-helpers.md) | `findLink`, `findReference`, `findAsset`, rich text, asset URLs and transform parameters                           |
| [visual-editor.md](./docs/visual-editor.md)     | Live editing, how `/rsc` live editing works and its security checks, sync functions and events                     |
| [vite-plugin.md](./docs/vite-plugin.md)         | `@localess/react/vite`, components from a folder, `fallbackComponent`                                              |
| [api-reference.md](./docs/api-reference.md)     | Every export of every entry point                                                                                  |

Guides on the Localess website: [Next.js](https://localess.app/docs/frameworks/next),
[React Router](https://localess.app/docs/frameworks/react-router), [TanStack Start](https://localess.app/docs/frameworks/tanstack-start).

## AI coding agents

This package ships its documentation for AI coding agents: [`AGENTS.md`](./AGENTS.md) (rules and an index) and [`docs/`](./docs) (one file
per topic). They describe the version you installed. Agents do not search `node_modules` on their own, so in your app's folder run:

```bash
npx @localess/cli agents-md
```

It copies the rules and the doc index of each installed `@localess/*` package into your project's `AGENTS.md`, and makes `CLAUDE.md` import
it for Claude Code. Run it again after upgrading, or check it in CI with `--check`. It replaces the `SKILL.md` of 4.x, which is no longer
shipped: remove an `@node_modules/@localess/react/SKILL.md` line from your agent instructions.

## License

[MIT](./LICENSE) © [Lessify](https://github.com/Lessify)
