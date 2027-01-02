# Next.js (App Router)

| Mode                                                  | Config                                 | Who fetches, and when                 | The token                              | Import from                                                    |
| ----------------------------------------------------- | -------------------------------------- | ------------------------------------- | -------------------------------------- | -------------------------------------------------------------- |
| [SSR](#ssr-pages-rendered-on-a-server)                | the default, or `output: 'standalone'` | the server, on a request, then cached | on the server only                     | `@localess/react/rsc`                                          |
| [SSG](#ssg-a-static-export)                           | `output: 'export'`                     | the build                             | in the build only                      | `@localess/react/ssr` in the page, `@localess/react` elsewhere |
| [SPA](#spa-one-exported-page-rendered-in-the-browser) | `output: 'export'`, one page           | the browser                           | in the browser, so only a Public token | `@localess/react`                                              |

For a site made of Localess pages, choose SSR or SSG: the content is in the HTML, and the token stays private. The SPA is for an app that
has to be browser-only for another reason.

Every example uses `resolveLocaleAndSlug`, the helper in [setup.md](setup.md#routing-cms-pages), as `lib/route.ts`, and types from
`@localess/cli` ([setup.md](setup.md#generated-content-types)).

**A new Next.js 16 app has Cache Components on: turn it off.** `create-next-app` writes `cacheComponents: true` and
`partialPrefetching: true` into `next.config.ts`. Remove both. With them `next build` stops at these pages, SSR and SSG alike ("encountered
uncached or runtime data during prerendering", or "the unstable value `Date.now()`"). The pages here use Next.js's `fetch` cache instead.
The way out that the error offers, `export const instant = false`, builds, but then a missing page answers `200`: the answer has started
before `notFound()` runs.

## SSR: pages rendered on a server

One server-only file creates the client and registers the components:

```tsx
// lib/localess.ts: imported by the layout, and by whatever fetches
import 'server-only'; // the build fails if a Client Component imports this file
import { defineLocaless, localessClient } from '@localess/react/rsc';
import { Footer, HeroSection, Page } from '@/components/localess';

// Set LOCALESS_PREVIEW=true only on the deployment editors open in the Visual Editor.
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
import { LocalessApiError, LocalessDocument, type Content } from '@localess/react/rsc';
import { client } from '@/lib/localess';
import { resolveLocaleAndSlug } from '@/lib/route';
import type { Page } from '../../.localess/localess';

async function getPage(slug: string, locale?: string): Promise<Content<Page>> {
  try {
    return await client.getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true });
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) notFound();
    throw error; // a token or network problem is not a missing page
  }
}

export default async function CmsPage({ params }: { params: Promise<{ path?: string[] }> }) {
  const { locale, slug } = resolveLocaleAndSlug((await params).path);
  return <LocalessDocument document={await getPage(slug, locale)} />;
}
```

Interface text, such as a header's labels, comes from `client.getTranslations(locale)` in the same Server Component. If a schema component
fetches with the client, give the client a file of its own: in one file with `defineLocaless()`, the component would import the file that
imports the component.

Keep schema components on the server too, and pass resolved URLs and children to a small `'use client'` component for state and event
handlers: [components.md](components.md#interactive-blocks-in-nextjs-app-router).

### The preview deployment

Run two deployments of the same code: production, and a preview deployment that editors open in the Visual Editor, with
`LOCALESS_PREVIEW=true` and a Preview token. Use a variable of your own, not `NODE_ENV`: every deployed build, the preview included, runs
with `NODE_ENV=production`. On the preview deployment these pages show drafts and update live in the Visual Editor, through a Server Action
that ships with the SDK, so nothing is registered in the browser. How that works, its security checks, and the headers that let the editor
frame the site: [visual-editor.md](visual-editor.md).

### Caching and revalidating

There are two caches, and a request should use one:

- **The client's own**, `cacheTTL`: in memory, per server process. Each serverless instance starts empty, and Next.js cannot clear it:
  `revalidatePath` and `revalidateTag` do not reach it.
- **Next.js's data cache**, through `fetchInit`. A request with `fetchInit.next` or `fetchInit.cache` skips the client's cache entirely, so
  revalidating in Next.js is enough.

Set `fetchInit` in `localessClient()` for every request, as above, or in one call's params:

```typescript
await client.getContentBySlug<Page>('blog/my-post', { fetchInit: { next: { revalidate: 60 } } });
```

`revalidate` is in seconds. `cache: 'no-store'` keeps the preview's pages dynamic, even with `generateStaticParams()`. Set no `cacheTTL`: a
request with `fetchInit` skips the client's cache.

When `next` has no `tags` of its own, the client tags each request:

| Tag                              | Request                     |
| -------------------------------- | --------------------------- |
| `localess`                       | every request               |
| `localess:space:<spaceId>`       | every request to that space |
| `localess:slug:<fullSlug>`       | `getContentBySlug`          |
| `localess:content:<id>`          | `getContentById`            |
| `localess:links`                 | `getLinks`                  |
| `localess:translations:<locale>` | `getTranslations`           |

`localessCacheTags(spaceId, target)` returns the same list, broadest first, so a route that refreshes pages after a publish builds the tags
the same way. Revalidate the space tag: a page also shows other documents, through `references` and `links`, so refreshing only the
published document's own slug leaves those pages stale.

In Localess, in your space's Settings → Webhooks, add a webhook with the URL of this route, `https://example.com/api/revalidate`, and the
events `content.published`, `content.unpublished`, `content.changed` (it covers a deleted or moved page) and `translation.published`. Turn
on **Sign deliveries**, and keep the secret it shows once, `whsec_…`, in `LOCALESS_WEBHOOK_SECRET`:

```typescript
// app/api/revalidate/route.ts
import { createHmac, timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { localessCacheTags } from '@localess/react/rsc';

/** Whether Localess signed `body`, exactly as received, in the last 5 minutes (https://www.standardwebhooks.com). */
function isFromLocaless(headers: Headers, body: string): boolean {
  const key = Buffer.from(process.env.LOCALESS_WEBHOOK_SECRET!.replace('whsec_', ''), 'base64');
  if (key.length === 0) throw new Error('LOCALESS_WEBHOOK_SECRET is empty');

  const timestamp = headers.get('webhook-timestamp');
  if (!(Math.abs(Date.now() / 1000 - Number(timestamp)) < 300)) return false;

  const signed = `${headers.get('webhook-id')}.${timestamp}.${body}`;
  const expected = Buffer.from('v1,' + createHmac('sha256', key).update(signed).digest('base64'));
  const received = Buffer.from(headers.get('webhook-signature') ?? '');
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function POST(request: Request) {
  if (!isFromLocaless(request.headers, await request.text())) {
    return new Response('Unauthorized', { status: 401 });
  }
  // [localess, localess:space:<spaceId>, …]: index 1 is the space tag, whatever the target
  const spaceTag = localessCacheTags(process.env.LOCALESS_SPACE_ID!, { kind: 'links' })[1];
  revalidateTag(spaceTag, { expire: 0 }); // Next.js 15 and earlier: revalidateTag(spaceTag)
  return Response.json({ revalidated: spaceTag });
}
```

`{ expire: 0 }` makes the next request fetch fresh content. `'max'` instead serves the cached page once more while it refreshes in the
background. The narrower tags (`localess:slug:<fullSlug>`, `localess:links`, `localess:translations:<locale>`) suit a route that knows
exactly what changed and that no other page shows it. The body names it: `{ event, spaceId, timestamp, data: { id, fullSlug } }` (`data` is
empty for `translation.*` events), with `previousFullSlug` after a rename or a move. A folder sends one event for everything under it.

Localess sends each delivery once, without a retry, so keep a `revalidate` time as well. With a CDN in front of Localess, set the token's
Cache TTL to `0` (Settings → Access Tokens): the CDN could otherwise answer with the version before for another minute, and Next.js would
cache that.

A `tags` array of your own replaces the generated tags rather than adding to them. The types are `LocalessFetchInit`
(`{ next?: { revalidate?, tags? }, cache? }`) and `LocalessCacheTarget` (`{ kind: 'slug', slug }`, `{ kind: 'content', id }`,
`{ kind: 'links' }`, `{ kind: 'translations', locale }`).

## SSG: a static export

With `output: 'export'` the build fetches every page and writes it to `out/`, and any static host serves it. There is no server at request
time, and the token is in no file of the site.

```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = { output: 'export' };

export default nextConfig;
```

**Import nothing from `/rsc`, in any file.** Its `LocalessDocument` stops the build with "Server Actions are not supported with static
export", and with webpack so does any other value from it. The pages import from `/ssr`, and the schema components from `@localess/react`.

### A rebuild must not reuse old content

`next build` keeps what `fetch` returned in `.next/cache/fetch-cache`, and the next build reads it from there instead of from Localess: the
rebuild after a publish writes the old content again. It happens wherever `.next/cache` survives between builds: on your computer, and in a
CI or a host that restores it. Delete that folder before each build, and keep the rest of `.next/cache`, which makes builds faster:

```json
{ "scripts": { "build": "rm -rf .next/cache/fetch-cache && next build" } }
```

### Listing the pages

The build needs every path before it renders a page. `generateStaticParams()` reads the list with the client the page uses:

```tsx
// app/[[...path]]/page.tsx
import { client } from '@/lib/localess';

export async function generateStaticParams() {
  const links = await client.getLinks({ kind: 'document' });
  return [{ path: [] }, ...Object.values(links).map(link => ({ path: link.fullSlug.split('/') }))]; // { path: [] } is `/`
}
```

- **List `/` yourself.** `getLinks()` returns documents, so it has `/home` but not `/`, and without `/` the site has no home page. Keep
  `/home` in the list too: `findLink` returns it for a link to the home document.
- **With the locale in the URL**, list every page once per locale, and each locale's own home page: `/de`, `/de/home`, `/de/blog/a`. The
  client does not list a space's locales: keep that list in your app.
- **`/` cannot redirect** to the default locale without a server. Render `<meta httpEquiv="refresh" content="0;url=/en" />` for it.

Next.js follows no links, so what is not in the list is not in the site.

### Without live editing

Use `/ssr`, the smallest bundle. `LocalessServerDocument` renders the document without sync, and adds no editor attributes of its own. Those
that your components spread, with `localessEditable()`, stay in the HTML and do nothing.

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
// app/[[...path]]/page.tsx, below generateStaticParams()
import { LocalessServerDocument } from '@localess/react/ssr';
import { resolveLocaleAndSlug } from '@/lib/route';
import type { Page } from '../../.localess/localess';

export default async function CmsPage({ params }: { params: Promise<{ path?: string[] }> }) {
  const { locale, slug } = resolveLocaleAndSlug((await params).path);
  const content = await client.getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true });
  return <LocalessServerDocument document={content} />;
}
```

A slug that is missing fails the build, which is right here: every path comes from the list Localess gave.

### Live editing on a static export

`/rsc`'s Server Action cannot run without a server. Render the default export's client-side `LocalessDocument` instead. It keeps the
document in state and applies editor events in the browser.

Next.js bundles Server and Client Components into separate module graphs, and `defineLocaless()` stores the components and the sync flag in
module state. The blocks render in the Client Component here, so call `defineLocaless()` in the `'use client'` file that renders
`LocalessDocument`, not in a server file. It takes no token: the page already holds its content, and the editor sends the edits.

```tsx
// app/[[...path]]/page-client.tsx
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
`server-only`, and that file no longer calls `defineLocaless()`:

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
// app/[[...path]]/page.tsx, below generateStaticParams()
import { resolveLocaleAndSlug } from '@/lib/route';
import type { Page } from '../../.localess/localess';
import PageClient from './page-client';

export default async function CmsPage({ params }: { params: Promise<{ path?: string[] }> }) {
  const { locale, slug } = resolveLocaleAndSlug((await params).path);
  const content = await client.getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true });
  return <PageClient content={content} />;
}
```

A static export is fixed at build time: editors see the content of the last build, with their live edits on top, until the next build. Build
the site twice: the public export with sync off, and a preview export for the editor with `NEXT_PUBLIC_LOCALESS_PREVIEW=true` and a client
with a Preview token and `version: 'draft'`, and rebuild the preview on publish.

**Rebuild on publish:** in Localess, in your space's Settings → Webhooks, add a webhook with your host's build hook as its URL and the
events `content.published`, `content.unpublished` and `translation.published`. `content.changed` also tells you of a deleted or moved page,
but comes with every saved draft too.

With a server, prefer [SSR](#ssr-pages-rendered-on-a-server) and `/rsc`'s `LocalessDocument`, which needs none of this.

## SPA: one exported page, rendered in the browser

Next.js has no SPA mode of its own. `output: 'export'` can write one page, which the host answers every path with and which renders the site
in the browser. The browser fetches, so the token is a Public token.

```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // `next dev` refuses the paths generateStaticParams() does not list, so it runs without the export
  output: process.env.NODE_ENV === 'production' ? 'export' : undefined,
};

export default nextConfig;
```

```tsx
// app/[[...path]]/page.tsx
import { BrowserOnly } from './browser-only';

export function generateStaticParams() {
  return [{ path: [] }]; // out/index.html, and nothing else
}

export default function Page() {
  return <BrowserOnly />;
}
```

```tsx
// app/[[...path]]/browser-only.tsx
'use client';
import dynamic from 'next/dynamic';

// the build renders the page once for every URL, so it must not render the site
export const BrowserOnly = dynamic(() => import('@/site').then(module => module.Site), { ssr: false });
```

The client has a file of its own. Next.js puts only variables that start with `NEXT_PUBLIC_` in the browser:

```ts
// lib/localess.ts
import { localessClient } from '@localess/react';

export const space = { origin: process.env.NEXT_PUBLIC_LOCALESS_ORIGIN!, spaceId: process.env.NEXT_PUBLIC_LOCALESS_SPACE_ID! };

export const client = localessClient({
  ...space,
  token: process.env.NEXT_PUBLIC_LOCALESS_PUBLIC_TOKEN!, // a Public token: it is in the JavaScript every visitor downloads
});
```

`@/site` renders the page at the URL. It imports everything from `@localess/react`, never from `/rsc`:

```tsx
// site.tsx
'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { defineLocaless, LocalessApiError, LocalessDocument, type Content } from '@localess/react';
import { Footer, HeroSection, Page } from '@/components/localess';
import { client, space } from '@/lib/localess';
import { resolveLocaleAndSlug } from '@/lib/route';

defineLocaless({
  ...space,
  enableSync: process.env.NEXT_PUBLIC_LOCALESS_PREVIEW === 'true',
  components: { Page, HeroSection, Footer },
});

export function Site() {
  const { locale, slug } = resolveLocaleAndSlug(usePathname().split('/').filter(Boolean));
  const key = `${locale}/${slug}`;
  const [state, setState] = useState<{ key: string; content?: Content; error?: unknown }>();

  useEffect(() => {
    let current = true; // ignore an answer that arrives after the visitor left the page
    client.getContentBySlug(slug, { locale, resolveLink: true, resolveReference: true }).then(
      content => current && setState({ key, content }),
      error => current && setState({ key, error })
    );
    return () => {
      current = false;
    };
  }, [key, slug, locale]);

  if (state?.key !== key) return <p>Loading…</p>; // nothing yet, or the answer for the page before
  if (state.error instanceof LocalessApiError && state.error.status === 404) return <h1>404: there is no page here</h1>;
  if (state.error) return <p role="alert">The content could not be loaded. Try again later.</p>;
  return <LocalessDocument document={state.content!} />;
}
```

With TanStack Query or SWR, fetch as in [vite.md](vite.md#tanstack-query-or-swr). What editors see with a Public token:
[vite.md](vite.md#live-edits).

**Links go through `history.pushState()`, not `next/link`.** Next.js follows it, so `usePathname()` gives the new URL and the back button
works. `next/link` asks the host for files of the next page, which this build does not have, and then loads the page in full.

```tsx
// site-link.tsx
'use client';
import type { ComponentProps, MouseEvent } from 'react';

export function SiteLink({ href, ...rest }: ComponentProps<'a'> & { href: string }) {
  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    // leave a new tab or window to the browser
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.history.pushState(null, '', href);
    window.scrollTo(0, 0);
  }
  return <a href={href} onClick={navigate} {...rest} />;
}
```
