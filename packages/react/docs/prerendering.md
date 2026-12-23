# Static rendering and prerendering

## A static page without live editing

Use `@localess/react/ssr`, the smallest bundle. Its renderers are `LocalessServerComponent` and `LocalessServerDocument`: the same schema
lookup and fallback as `LocalessComponent` and `LocalessDocument`, with no editor attributes and no sync.

Under Next.js `output: 'export'`, import nothing from `/rsc`: its `LocalessDocument` stops the build with "Server Actions are not supported
with static export", and with webpack so does any other value from it. The file that sets the SDK up imports from `/ssr`, and the schema
components from `@localess/react`:

```ts
// lib/localess.ts, imported by the layout too
import 'server-only'; // the build fails if a Client Component imports this file
import { defineLocaless, localessClient } from '@localess/react/ssr';
import { Footer, HeroSection, Page } from '@/components/localess';

const space = { origin: process.env.LOCALESS_ORIGIN!, spaceId: process.env.LOCALESS_SPACE_ID! };

export const client = localessClient({ ...space, token: process.env.LOCALESS_API_TOKEN! });

defineLocaless({ ...space, components: { Page, HeroSection, Footer } });
```

```tsx
import { LocalessServerDocument } from '@localess/react/ssr';
import { client } from '@/lib/localess';
import type { Page } from '../../.localess/localess';

export default async function HomePage({ params }: { params: Promise<{ locale?: string }> }) {
  const { locale } = await params;
  const content = await client.getContentBySlug<Page>('home', {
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

Next.js bundles Server and Client Components into separate module graphs, and `defineLocaless()` stores the components and the sync flag in
module state. The blocks render in the Client Component here, so call `defineLocaless()` in the `'use client'` file that renders
`LocalessDocument`, not in a server file. It takes no token: the page already holds its content, and the editor sends the edits.

```tsx
// app/[locale]/page-client.tsx
'use client';
import { defineLocaless, LocalessDocument } from '@localess/react';
import type { Content } from '@localess/react';
import { Footer, HeroSection, Page } from '@/components/localess';

defineLocaless({
  origin: process.env.NEXT_PUBLIC_LOCALESS_ORIGIN!,
  spaceId: process.env.NEXT_PUBLIC_LOCALESS_SPACE_ID!,
  enableSync: process.env.NEXT_PUBLIC_LOCALESS_PREVIEW === 'true',
  components: { Page, HeroSection, Footer },
});

export default function PageClient({ content }: { content: Content }) {
  return <LocalessDocument document={content} />;
}
```

The page that renders it is a Server Component that fetches at build time and passes the content down. The client is in a file that imports
`server-only`, so its token is in no file of the site:

```ts
// lib/localess.ts
import 'server-only'; // the build fails if a Client Component imports this file
import { localessClient } from '@localess/react/ssr';

export const client = localessClient({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!,
});
```

```tsx
// app/[locale]/page.tsx
import { client } from '@/lib/localess';
import type { Page } from '../../.localess/localess';
import PageClient from './page-client';

const LOCALES = ['en', 'de']; // the client does not list a space's locales

export function generateStaticParams() {
  return LOCALES.map(locale => ({ locale }));
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const content = await client.getContentBySlug<Page>('home', { locale, resolveLink: true, resolveReference: true });
  return <PageClient content={content} />;
}
```

A static export is fixed at build time: editors see the content of the last build, with their live edits on top, until the next build. Build
the site twice: the public export with sync off, and a preview export for the editor with `NEXT_PUBLIC_LOCALESS_PREVIEW=true` and a client
with a Preview token and `version: 'draft'`, and rebuild the preview on publish.

For `default` and `standalone` builds, prefer `/rsc`'s `LocalessDocument`, which needs none of this.

**React Router v7 (`ssr: false` with `prerender`) and TanStack Start (`prerender`)** need no call of yours: the `localess()` Vite plugin's
`virtual:localess` sets up the build and the browser alike. Set `enableSync: true` in `localess()`, import `virtual:localess` in a module
the browser loads (the root route), and render the default export's `LocalessDocument`, not `/ssr`'s.

## Prerendering pages

To prerender CMS pages, the build needs the list of paths before it renders any page. Read it with the client the pages use.

- **List `/` yourself.** `getLinks()` returns documents, so it has `/home` but not `/`, and without `/` the site has no home page. Keep
  `/home` in the list too: `findLink` returns it for a link to the home document. The examples take `home` as the slug served at `/`, as
  [setup.md](setup.md#routing-cms-pages) does.
- **With the locale in the URL**, list every page once per locale, and each locale's own home page: `/de`, `/de/home`, `/de/blog/a`. The
  client does not list a space's locales: keep that list in your app.

**React Router v7 and TanStack Start** compute the list in their config file, which runs before any Vite plugin or virtual module exists.
Import the client's file there by a relative path. It works because that file imports only `@localess/react/ssr`, not `virtual:localess`:

```ts
// react-router.config.ts
import type { Config } from '@react-router/dev/config';
import { client } from './app/localess.server';

export default {
  ssr: false,
  async prerender() {
    const links = await client.getLinks({ kind: 'document' });
    return ['/', ...Object.values(links).map(link => `/${link.fullSlug}`)];
  },
} satisfies Config;
```

```ts
// vite.config.ts (TanStack Start)
import { defineConfig } from 'vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { localess } from '@localess/react/vite';
import { client } from './src/localess.server';

export default defineConfig(async () => {
  const links = await client.getLinks({ kind: 'document' });
  return {
    plugins: [
      localess({ origin: '...', spaceId: '...', componentsDir: 'src/components/localess' }),
      tanstackStart({
        prerender: { enabled: true, crawlLinks: false },
        pages: [{ path: '/' }, ...Object.values(links).map(link => ({ path: `/${link.fullSlug}` }))],
      }),
    ],
  };
});
```

`crawlLinks: false` matters: by default TanStack Start also follows every link on the pages, and one that answers `404` fails the build.
Editors can cause that: `findLink` returns `/not-found` for a document that was deleted or is not published, and a folder has a path but no
page. The list holds every document already, and TanStack Start adds the routes without parameters itself. React Router and Next.js follow
no links.

The config file and the pages run in different module graphs, so each has its own instance of the client and its own cache.

A config file does not read `.env` into `process.env` by itself. If the client's file takes its settings from there, load them before the
import runs, for example with `node --env-file=.env`, or set them in the build's environment.

**Next.js `output: 'export'`**: `generateStaticParams()` imports the same client as the page.

```ts
// app/[[...path]]/page.tsx
import { client } from '@/lib/localess';

export async function generateStaticParams() {
  const links = await client.getLinks({ kind: 'document' });
  return [{ path: [] }, ...Object.values(links).map(link => ({ path: link.fullSlug.split('/') }))]; // { path: [] } is `/`
}
```
