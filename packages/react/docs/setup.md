# Setup: `localessInit`, the component registry and the client

## Install

```bash
npm install @localess/react
```

Peer dependencies: `react` and `react-dom` 17, 18 or 19. Optional: `next` 13 to 16 (used only by `/rsc`'s live-edit Server Action, through
`next/cache`) and `vite` 5 to 8 (used only by `@localess/react/vite`).

## `localessInit()`

Call it once, when the app starts, in a module of its own that the root layout (App Router), `_app.tsx` or your app's first module imports.
It only sets module-level state, so it is safe in a Server Component. Every entry point exports it and they share one state; import it from
the entry point the rest of the file uses (`/rsc` in a Next.js App Router app, as in the complete example below).

In Next.js, a route handler, `generateStaticParams` or `sitemap.ts` does not load the layout: a module that calls `getLocalessClient()`
there imports the init module itself (`import "@/lib/localess";`), or `getLocalessClient()` throws.

```typescript
import { localessInit } from '@localess/react';

localessInit({
  // Required
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!,

  // Optional client settings
  version: process.env.LOCALESS_PREVIEW === 'true' ? 'draft' : undefined, // drafts need a Preview token
  cacheTTL: 300, // seconds; false disables the cache; default 300
  debug: false,

  // React settings
  enableSync: process.env.LOCALESS_PREVIEW === 'true', // Visual Editor sync: only on the deployment editors use
  components: {
    Page, // shorthand for Page: Page; keys are schema ids
    HeroSection,
    Footer,
  },
  fallbackComponent: UnknownBlock, // rendered when no component is registered for a schema
});
```

It returns the `LocalessClient` it created. Calling it again replaces the client, the registry and the sync setting.

**The token.** Localess issues three kinds, all in the space settings:

| Token                | Reads                                            | Where it may go                                         |
| -------------------- | ------------------------------------------------ | ------------------------------------------------------- |
| Preview (`prv_…`)    | drafts and published content                     | the server only: it is the secret token these docs mean |
| Public (`pub_…`)     | published content and translations only          | the server or the browser                               |
| Management (`mgt_…`) | nothing this SDK uses; it is for `@localess/cli` | never into an app                                       |

Use a Preview token for the deployment editors open in the Visual Editor, with `version: 'draft'`, so the page shows unpublished changes;
the API answers `403` to a draft request made with a Public token. A site that shows only published content can use either. A secret token
is safe here only because this code runs on the server. The one place a token goes to the browser is a second, client-side `localessInit()`
(see [prerendering.md](prerendering.md#live-editing-on-a-static-export)) or the Vite plugin (see [vite-plugin.md](vite-plugin.md)), and that
token must be a Public token.

The SDK checks the prefix. `localessInit()` throws for a Preview token in the browser, a Management token or one from before Localess 5.0.0
anywhere, and `version: 'draft'` with a Public token; the Vite plugin fails the build for any `token` but a Public one.
`localessTokenType(token)` and `localessTokenProblem(token, { runtime, version })` run the same check in code of your own.

Only for a deployment that is not public, such as an internal preview site behind a login or a VPN, `localessInit()` (and the Vite plugin,
`vite-plugin.md`) takes `dangerouslyAllowPreviewTokenInBrowser: true`: a Preview token then runs in the browser, and the client logs a
warning once. Every visitor can still read the token and use it to read every draft of the space, so never set it on a public site.

Keep the app's token out of `LOCALESS_TOKEN`: `@localess/cli` reads that variable, with `LOCALESS_SPACE` and `LOCALESS_ORIGIN`, as its
Management token, so a job or shell that runs both would hand one token to the wrong consumer. These docs use `LOCALESS_API_TOKEN` for the
server and `LOCALESS_PUBLIC_TOKEN` for the browser.

### All options

`localessInit()` takes every option of the client (`LocalessClientOptions`, also what `/ssr`'s `localessClient()` takes) plus the React
ones:

| Option              | Default                                                                                              | Meaning                                                                                                                                                                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin`            | required                                                                                             | the Localess origin, with protocol: `https://my-localess.web.app`                                                                                                                                                                                                            |
| `spaceId`           | required                                                                                             | the space ID, from the space settings                                                                                                                                                                                                                                        |
| `token`             | required                                                                                             | a Preview or Public token (see above)                                                                                                                                                                                                                                        |
| `version`           | published                                                                                            | `'draft'` to fetch unpublished changes; needs a Preview token                                                                                                                                                                                                                |
| `cacheTTL`          | `300`                                                                                                | seconds the in-memory cache keeps a response; `false` turns it off                                                                                                                                                                                                           |
| `cache`             | the in-memory cache                                                                                  | your own cache, `ICache`: `get`, `set`, `has`, each may return a promise (Redis, KV); `get` returning `undefined` or `null` is a miss. It replaces `cacheTTL`                                                                                                                |
| `fetchInit`         | none                                                                                                 | framework `fetch` options; see [Caching in Next.js](#caching-in-nextjs)                                                                                                                                                                                                      |
| `timeoutMs`         | `15000`                                                                                              | milliseconds per attempt; `false` waits forever                                                                                                                                                                                                                              |
| `retry`             | `{ attempts: 3, baseDelayMs: 300, maxDelayMs: 5000, retryStatuses: [408, 429, 500, 502, 503, 504] }` | `LocalessRetryOptions`, or `false` for one attempt. `attempts` counts the first request, so 2 retries is `attempts: 3`; omitted fields keep their defaults. A timeout or network failure is retried like a listed status, and a `Retry-After` is honoured up to `maxDelayMs` |
| `fetch`             | the global `fetch`                                                                                   | a replacement, for instrumentation or tests                                                                                                                                                                                                                                  |
| `debug`             | `false`                                                                                              | Logs each request URL, and prints the configuration in production too                                                                                                                                                                                                        |
| `enableSync`        | `false`                                                                                              | loads the Visual Editor sync script; see [visual-editor.md](visual-editor.md)                                                                                                                                                                                                |
| `components`        | none                                                                                                 | the registry: schema id → component                                                                                                                                                                                                                                          |
| `fallbackComponent` | none                                                                                                 | Component rendered for a schema with no registered component; `false` renders nothing and logs no warning. Without it, a message naming the schema                                                                                                                           |

Cache keys leave out the token, so **never share one `cache` between a Public-token and a Preview-token client**: the Public one would be
served drafts the Preview one stored. With retries, a call can take about `attempts × timeoutMs`, plus the backoff, before it throws.

## Check the configuration

In development, `localessInit()` prints how it is configured, with `(default)` on what you did not set and `⚠` on a likely mistake:

```
[Localess] @localess/react 5.0.0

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

It prints once where the call runs: in the terminal on a server, as a collapsed group in the browser's console. It shows the token's type,
never its value. In production it prints with `debug: true` only. `@localess/react/vite` prints it in the terminal instead
([vite-plugin.md](vite-plugin.md)).

## The component registry

`components` maps each schema name to the component that renders it. `LocalessComponent` reads `data._schema` (the field is `_schema`, with
the underscore) and looks it up here. The keys must match the schema names configured in Localess exactly:

```typescript
components: {
  Page: Page,              // data._schema === 'Page'
  HeroSection: Hero,       // data._schema === 'HeroSection'
  CardGrid: CardGrid,      // data._schema === 'CardGrid'
}
```

`components` and `fallbackComponent` are typed `AnyLocalessComponent` (`React.ComponentType<LocalessSchemaProps<any>>`), so a component
typed for one schema (`LocalessSchemaProps<HeroSection>`) is accepted.

To read the registry: `getComponent('HeroSection')` and `getFallbackComponent()`.

The Vite plugin builds the registry from files instead of a hand-written map, and can match file names to schema names under a naming
strategy. See [vite-plugin.md](vite-plugin.md).

## Generated content types

Install `@localess/cli` as a dev dependency, log in once with `npx @localess/cli login` (it asks for the origin, the space ID and a
Management token), then run `npx @localess/cli type generate`. It writes TypeScript types for your schemas to `.localess/localess.d.ts` in
the folder you run it from, usually the project root. Each schema becomes a type named after its id (`HeroSection`), and the file also
declares the field shapes it uses: a rich text field is `LocalessContentRichText`, a link `LocalessContentLink`, an asset
`LocalessContentAsset`, a reference `LocalessContentReference`. Use them as the type parameter of `LocalessSchemaProps`, `Content`,
`getContentBySlug` and `useLocaless`:

```typescript
import type { Content, LocalessSchemaProps } from '@localess/react';
import type { HeroSection, Page } from './.localess/localess';
```

`Content`, `LocalessSchemaProps` and the other SDK types come from `@localess/react`, not from the generated file. Import the generated file
by a path relative to the importing file (from `app/[locale]/page.tsx`, `../../.localess/localess`), or add a path alias for it.

If your schemas are defined in code with `@localess/schema`, do not generate: infer the types with `InferContent` instead, so they change in
the same commit as the schema (`node_modules/@localess/schema/docs/inference.md`,
[on GitHub](https://github.com/localess/localess-js/blob/main/packages/schema/docs/inference.md)). Use one source per space.

## Fetching content with the client

`getLocalessClient()` returns the client `localessInit()` created, and throws if it has not run.

```typescript
import { getLocalessClient } from '@localess/react/rsc';
import type { Page } from './.localess/localess';

const client = getLocalessClient();
const [content, translations] = await Promise.all([
  client.getContentBySlug<Page>('home', { locale: 'en', resolveLink: true, resolveReference: true }),
  client.getTranslations('en'),
]);
```

The client's methods:

| Method                               | Returns                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------ |
| `getContentBySlug<T>(slug, params?)` | `Content<T>`: one document by its full slug (`'blog/my-post'`)                       |
| `getContentById<T>(id, params?)`     | `Content<T>`: one document by its id                                                 |
| `getLinks(params?)`                  | `Links`: every folder and document, keyed by id; each has `fullSlug`, `kind`, `name` |
| `getTranslations(locale, params?)`   | `Translations`: key → text for one locale                                            |

`ContentFetchParams` (the `params` of both content methods), every field optional:

| Field              | Default                    | Effect                                                                                                              |
| ------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `locale`           | the space's default locale | ISO 639-1 code of the locale to fetch                                                                               |
| `version`          | the client's `version`     | `'draft'` for unpublished changes (Preview token)                                                                   |
| `resolveLink`      | `false`                    | fills `content.links`, which `findLink` needs to resolve document links                                             |
| `resolveReference` | `false`                    | fills `content.references` with each referenced document, one level deep                                            |
| `resolveAsset`     | `false`                    | fills `content.assets` with each asset's metadata (`name`, `extension`, `type`, `alt`), not its URL                 |
| `fetchInit`        | the client's `fetchInit`   | framework `fetch` options, such as Next.js `{ next: { revalidate } }`; see [Caching in Next.js](#caching-in-nextjs) |

`LinksFetchParams`: `kind` (`'document'` or `'folder'`, default both), `parentSlug`, `excludeChildren`, `version`. Locales of the space are
not listed by the client: keep them in your app's config.

Responses are cached in memory for `cacheTTL` seconds (default 300). On a deployment editors preview, set `cacheTTL: false` so a reload
shows a saved change at once. In Next.js, prefer its data cache: [Caching in Next.js](#caching-in-nextjs).

Fetch with the secret token on the server: in Server Components, route handlers and loaders. Fetching in the browser (`useLocaless`, or any
call after a client-side `localessInit()`) needs a public token.

`getContentBySlug` and `getContentById` throw `LocalessApiError` on a non-2xx response; check its `status`.

## Missing content: a 404 page

A slug with no document throws `LocalessApiError` with `status === 404`. Turn that into the framework's 404, and rethrow every other error:
a `401`/`403` is a token problem and an unreachable origin is a different error, and neither should look like a missing page.

Next.js App Router:

```tsx
import { notFound } from 'next/navigation';
import { getLocalessClient, LocalessApiError, type Content } from '@localess/react/rsc';
import type { Page } from '../../.localess/localess';

async function getPage(slug: string, locale?: string): Promise<Content<Page>> {
  try {
    return await getLocalessClient().getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true });
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) notFound();
    throw error;
  }
}
```

React Router v7, in the loader:

```ts
if (error instanceof LocalessApiError && error.status === 404) {
  throw new Response('Not Found', { status: 404 });
}
throw error;
```

TanStack Start: have the server function return `null` on a 404, and `throw notFound()` (from `@tanstack/react-router`) in the route's
loader when it does.

## Routing CMS pages

Localess documents have slugs, not routes, and no document is the home page by itself. Serve them from one catch-all route and map its path
to a slug and a locale:

| Framework          | Catch-all route                                                                                             | Path segments                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Next.js App Router | `app/[[...path]]/page.tsx`                                                                                  | `(await params).path`                      |
| React Router v7    | `route('*', 'routes/catch-all.tsx')`, plus `index('routes/catch-all.tsx')` for `/` (each with its own `id`) | `params['*']`, a string: split it on `/`   |
| TanStack Start     | `src/routes/$.tsx`                                                                                          | `params._splat`, a string: split it on `/` |

```ts
// lib/route.ts
const LOCALES = ['en', 'de', 'fr']; // the space's locales; the client does not list them
const HOME_SLUG = 'home'; // your convention: the document served at '/'

export function resolveLocaleAndSlug(segments: string[] = []): { locale?: string; slug: string } {
  const locale = LOCALES.includes(segments[0]) ? segments[0] : undefined;
  const rest = locale ? segments.slice(1) : segments;
  return { locale, slug: rest.length > 0 ? rest.join('/') : HOME_SLUG };
}
// []                   → { slug: 'home' }
// ['de']               → { locale: 'de', slug: 'home' }
// ['de', 'blog', 'a']  → { locale: 'de', slug: 'blog/a' }
```

Give the home document the slug you chose in Localess. `findLink` builds paths from full slugs, so a link to it is `/home`: either serve
that path too (the helper above does), or turn it into `/` where you render links.

## A separate client for build scripts

A config file that runs before your app's module graph exists, such as `react-router.config.ts` or `vite.config.ts` listing the pages to
prerender, cannot reach the `localessInit()` client. Build one there with `localessClient` from `@localess/react/ssr`:

```typescript
import { localessClient } from '@localess/react/ssr';

const client = localessClient({ origin, spaceId, token });
const links = await client.getLinks({ kind: 'document' });
```

Do not import `@localess/client` directly in an app. Everything an app needs from it is re-exported by `@localess/react`.

## Caching in Next.js

There are two caches, and a request should use one:

- **The client's own**, `cacheTTL`: in memory, per server process. Each serverless instance starts empty, and Next.js cannot clear it:
  `revalidatePath` and `revalidateTag` do not reach it.
- **Next.js's data cache**, through `fetchInit`. A request with `fetchInit.next` or `fetchInit.cache` skips the client's cache entirely, so
  revalidating in Next.js is enough.

Set `fetchInit` in `localessInit()` for every request, or in one call's params:

```typescript
localessInit({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!,
  // no-store keeps preview pages dynamic, even with generateStaticParams; revalidate is in seconds
  fetchInit: preview ? { cache: 'no-store' } : { next: { revalidate: 3600 } },
  // no cacheTTL: a request with fetchInit skips the client cache
  components: { Page, HeroSection },
});

await getLocalessClient().getContentBySlug<Page>('blog/my-post', { fetchInit: { next: { revalidate: 60 } } });
```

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
published document's own slug leaves those pages stale. Point the space's publish webhook at this route, with the secret in its URL
(`https://example.com/api/revalidate?secret=…`); the route reads nothing else from the request:

```typescript
// app/api/revalidate/route.ts
import { revalidateTag } from 'next/cache';
import { localessCacheTags } from '@localess/react/rsc';

export async function POST(request: Request) {
  if (new URL(request.url).searchParams.get('secret') !== process.env.REVALIDATE_SECRET) {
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
exactly what changed and that no other page shows it.

A `tags` array of your own replaces the generated tags rather than adding to them. The types are `LocalessFetchInit`
(`{ next?: { revalidate?, tags? }, cache? }`) and `LocalessCacheTarget` (`{ kind: 'slug', slug }`, `{ kind: 'content', id }`,
`{ kind: 'links' }`, `{ kind: 'translations', locale }`).

## Next.js App Router, complete

```tsx
// lib/localess.ts: imported by the layout, and by any route handler that calls getLocalessClient()
import { localessInit } from '@localess/react/rsc';
import { Footer, HeroSection, Page } from '@/components/localess';

// Set LOCALESS_PREVIEW=true only on the deployment editors open in the Visual Editor.
const preview = process.env.LOCALESS_PREVIEW === 'true';

localessInit({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!, // a Preview token on the preview deployment, a Public token on production
  version: preview ? 'draft' : undefined,
  cacheTTL: preview ? false : 300,
  enableSync: preview,
  components: { Page, HeroSection, Footer },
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
import { getLocalessClient, LocalessApiError, LocalessDocument } from '@localess/react/rsc';
import { resolveLocaleAndSlug } from '@/lib/route';
import type { Page } from '../../.localess/localess';

export default async function CmsPage({ params }: { params: Promise<{ path?: string[] }> }) {
  const { locale, slug } = resolveLocaleAndSlug((await params).path);
  try {
    const content = await getLocalessClient().getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true });
    return <LocalessDocument document={content} />;
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) notFound();
    throw error; // a token or network problem is not a missing page
  }
}
```

Run two deployments of the same code: production, and a preview deployment that editors open in the Visual Editor, with
`LOCALESS_PREVIEW=true` and a Preview token. Use a variable of your own, not `NODE_ENV`: every deployed build, the preview included, runs
with `NODE_ENV=production`. On the preview deployment these pages show drafts and update live in the Visual Editor. How that works, and the
security checks, are in [visual-editor.md](visual-editor.md).
