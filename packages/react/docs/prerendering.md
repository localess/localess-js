# Static rendering and prerendering

## A static page without live editing

Use `@localess/react/ssr`, the smallest bundle. Its renderers are `LocalessServerComponent` and `LocalessServerDocument`: the same schema
lookup and fallback as `LocalessComponent` and `LocalessDocument`, with no editor attributes and no sync.

```tsx
import { getLocalessClient, LocalessServerDocument } from '@localess/react/ssr';
import type { Page } from '../../.localess/localess';

export default async function HomePage({ params }: { params: Promise<{ locale?: string }> }) {
  const { locale } = await params;
  const content = await getLocalessClient().getContentBySlug<Page>('home', {
    locale,
    resolveLink: true,
    resolveReference: true,
  });
  return <LocalessServerDocument document={content} />;
}
```

## Live editing on a static export

Under Next.js `output: 'export'` there is no server at request time, so `/rsc`'s Server Action cannot run. Render the default export's
client-side `LocalessDocument` (`import { LocalessDocument } from "@localess/react"`) instead. It keeps the document in state and applies
editor events in the browser.

It needs a second `localessInit()`, in the browser. Next.js bundles Server and Client Components into separate module graphs, and
`localessInit()` stores the registry and the sync flag in module state, so a call made only on the server leaves the browser graph empty.
This is true under every output mode; the static export only makes it the one place you need it.

Call `localessInit()` again in the `'use client'` file that renders `LocalessDocument`, with a public token (read-only, published content
and translations only). Never use the secret token here: this file is shipped to the browser.

```tsx
// app/[locale]/page-client.tsx
'use client';
import { localessInit, LocalessDocument } from '@localess/react';
import type { Content } from '@localess/react';
import { components } from '@/localess.config'; // the same map the server-side call uses

localessInit({
  origin: process.env.NEXT_PUBLIC_LOCALESS_ORIGIN!,
  spaceId: process.env.NEXT_PUBLIC_LOCALESS_SPACE_ID!,
  token: process.env.NEXT_PUBLIC_LOCALESS_PUBLIC_TOKEN!, // a public token, never the secret one
  enableSync: process.env.NEXT_PUBLIC_LOCALESS_PREVIEW === 'true',
  components,
});

export default function PageClient({ content }: { content: Content }) {
  return <LocalessDocument document={content} />;
}
```

The page that renders it is a Server Component that fetches at build time and passes the content down. `components` lives in a module of its
own so both calls import the same map:

```tsx
// app/[locale]/page.tsx
import { getLocalessClient } from '@localess/react/ssr';
import type { Page } from '../../.localess/localess';
import PageClient from './page-client';

const LOCALES = ['en', 'de']; // the client does not list a space's locales

export function generateStaticParams() {
  return LOCALES.map(locale => ({ locale }));
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const content = await getLocalessClient().getContentBySlug<Page>('home', { locale, resolveLink: true, resolveReference: true });
  return <PageClient content={content} />;
}
```

A static export is fixed at build time: editors see the content of the last build, with their live edits on top, until the next build. Build
the site twice: the public export with sync off, and a preview export for the editor with `NEXT_PUBLIC_LOCALESS_PREVIEW=true` (and a
server-side `localessInit()` with `version: 'draft'` and a Preview token), and rebuild the preview on publish.

The server-side call keeps the secret token for build-time fetching. Within one module graph, every entry point shares the same state:
`localessInit` from `@localess/react` and `getLocalessClient` from `@localess/react/ssr` read the same client.

For `default` and `standalone` builds, prefer `/rsc`'s `LocalessDocument`, which needs none of this.

**React Router v7 (`ssr: false` with `prerender`) and TanStack Start (`prerender`)** need no second call: the `localess()` Vite plugin's
`virtual:localess-init` sets up the build and the browser alike. Set `enableSync: true` in `localess()`, import `virtual:localess-init` in a
module the browser loads (the root route), and render the default export's `LocalessDocument`, not `/ssr`'s. The plugin's `token` reaches
the browser, so it must be a public one.

## Prerendering pages: two clients are expected

To prerender CMS pages, the build needs the list of paths before it renders any page. Where that list is computed decides how many clients
you build.

**React Router v7 and TanStack Start** compute the list in their config file, which runs as plain Node before any Vite plugin or virtual
module exists. `virtual:localess-init` cannot be imported there, so build a separate client with `localessClient` from
`@localess/react/ssr`. The pages themselves later render in the SSR module graph, where `virtual:localess-init` builds the app's client. Two
clients is correct, not something to merge; they call different endpoints (`getLinks` there, `getContentBySlug` here), so nothing is fetched
twice. Share the `{ origin, spaceId, token }` object if you want one source.

```ts
// react-router.config.ts
import type { Config } from '@react-router/dev/config';
import { localessClient } from '@localess/react/ssr';

async function getPrerenderPaths(): Promise<string[]> {
  const client = localessClient({ origin: '...', spaceId: '...', token: '...' });
  const links = await client.getLinks({ kind: 'document' });
  return Object.values(links).map(link => `/${link.fullSlug}`);
}

export default {
  ssr: false,
  async prerender() {
    return getPrerenderPaths();
  },
} satisfies Config;
```

```ts
// vite.config.ts (TanStack Start)
import { defineConfig } from 'vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { localessClient } from '@localess/react/ssr';
import { localess } from '@localess/react/vite';

async function getPrerenderPaths(): Promise<string[]> {
  const client = localessClient({ origin: '...', spaceId: '...', token: '...' });
  const links = await client.getLinks({ kind: 'document' });
  return Object.values(links).map(link => `/${link.fullSlug}`);
}

export default defineConfig(async () => {
  const pages = await getPrerenderPaths();
  return {
    plugins: [
      localess({ origin: '...', spaceId: '...', token: '...' }),
      tanstackStart({ prerender: { enabled: true }, pages: pages.map(path => ({ path })) }),
    ],
  };
});
```

**Next.js `output: 'export'`** can share one client. `generateStaticParams()` and the page are the same route module, evaluated once in one
build process, so a module-level constant works:

```ts
// lib/localess.ts
import { localessInit } from '@localess/react/ssr';

export const localess = localessInit({ origin: '...', spaceId: '...', token: '...' });
```

```ts
// app/[[...path]]/page.tsx
import { localess } from '@/lib/localess';

export async function generateStaticParams() {
  const links = await localess.getLinks({ kind: 'document' });
  return Object.values(links).map(link => ({ path: link.fullSlug.split('/') }));
}
```
