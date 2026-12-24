# Setup

## Install

```bash
npm install @localess/client
```

Node.js 24 or later. The package has no dependencies outside Localess's own `@localess/model` (the data types) and `@localess/live-preview`
(kept only for deprecated re-exports).

If your app uses a Localess framework package (`@localess/react`, `@localess/vue`, `@localess/nuxt`, `@localess/svelte`,
`@localess/angular`, `@localess/astro`), install and import that instead: each re-exports `localessClient` and the types below, and adds the
framework's rendering and Visual Editor support.

## Where it runs

The token travels with every request, so whoever runs the client can read it. The kind of app decides where that is:

| App                          | Create the client in                                                                                                        | Token             |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Rendered on a server (SSR)   | code only the server loads: API routes, server loaders, webhook handlers                                                    | Public or Preview |
| Prerendered by a build (SSG) | code only the build runs                                                                                                    | Public or Preview |
| Browser-only (SPA)           | the browser, [as below](#a-browser-only-app). With React, Vue, Svelte or Angular, take the client from its Localess package | Public only       |

In the first two, no file that reaches the browser imports `@localess/client`, not even with a Public token: the page arrives with its
content, so the browser has nothing to fetch.

## Tokens

Create tokens in Localess, in your space's Settings → Access Tokens.

| Token                | Reads                                   | Where to use it                                                |
| -------------------- | --------------------------------------- | -------------------------------------------------------------- |
| Public (`pub_…`)     | published content and translations only | anywhere, the browser included                                 |
| Preview (`prv_…`)    | drafts and published content            | on the server only: in the browser, every visitor reads drafts |
| Management (`mgt_…`) | nothing this SDK uses                   | `@localess/cli` only, never an app                             |

**Which one to use.** Every visitor can read a token that is in browser code, and use it. With a Public token they can read what the site
publishes anyway; with a Preview token they can read every draft of the space. So keep a Preview token on the server, and use a Public token
for anything that runs in the browser.

When the client is created, before any request, `localessClient()` throws an `Error` naming the fix for:

- a Preview token in a browser (where there is a `window`), unless `dangerouslyAllowPreviewTokenInBrowser` is set;
- a Management token (`mgt_…`);
- a value without a `pub_` or `prv_` prefix, such as a token from before Localess 5.0.0, which no longer works;
- `version: 'draft'` with a Public token, which reads published content only.

`localessTokenProblem(token, { version })` returns that problem or `undefined`, to run the same check in a build script, and
`localessTokenType(token)` returns `'public'`, `'preview'`, `'management'` or `undefined`. Only the prefix is read: whether a token exists,
and what it may do, is the API's to say. It checks for where it runs: pass `browser: true` in a build script, for a token that goes into a
browser bundle.

**A browser-only app that only editors can open**, such as a preview behind a login, can still use a Preview token: set
`dangerouslyAllowPreviewTokenInBrowser: true` next to `version: 'draft'` in `localessClient()`, and the error becomes a warning in the
console. Try it with a Public token first: the Visual Editor sends the current draft of a published document to the page. Only a document
that was never published needs the Preview token: without it, it is not found. Never set the option on a public site.

A test that runs in jsdom or happy-dom has a `window` too: create the client there with a Public token.

A request a token may not make, such as one call asking for `version: 'draft'` with a Public token, fails with a `LocalessApiError` of
status `401` or `403`, whose `hint` names the token type it needs and links to the space's token settings (`docs/errors.md`).

Keep the values in environment variables:

```bash
LOCALESS_ORIGIN=https://my-localess.web.app
LOCALESS_SPACE_ID=your-space-id
LOCALESS_API_TOKEN=your-api-token
```

Keep the app's token out of `LOCALESS_TOKEN`: `@localess/cli` reads that variable, with `LOCALESS_SPACE` and `LOCALESS_ORIGIN`, as its
Management token, so a job or shell that runs both would hand one token to the wrong consumer.

## Create the client

```typescript
import { localessClient } from '@localess/client';

export const client = localessClient({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!,
});
```

Create it once per token, in a module of its own, and import it where you fetch: the cache belongs to the instance, so a client created per
request never hits it.

## A browser-only app

An app without a server, such as a Vite SPA, fetches in the browser. If its framework has no Localess package (Solid, Lit, or no framework
at all), create the client there, with a Public token:

```typescript
// src/localess.ts
import { LocalessApiError, localessClient } from '@localess/client';
import type { Page } from '../.localess/localess';

const client = localessClient({
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN, // a Public token: it is in the JavaScript every visitor downloads
});

export async function loadPage(slug: string) {
  try {
    return await client.getContentBySlug<Page>(slug, { resolveLink: true, resolveReference: true, resolveAsset: true });
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) return undefined; // show your not-found page
    throw error; // an outage: show an error, not a missing page
  }
}
```

Vite gives the browser only variables that start with `VITE_`; other bundlers have a prefix of their own. Never put a Preview token in such
a variable.

If the site sends a `Content-Security-Policy`, it needs your Localess origin in `connect-src`, and in `img-src` and `media-src` for assets.

To edit such a page in the Visual Editor, add `@localess/live-preview`; to render rich text, `@localess/richtext`. Both work with any
framework. The page keeps its Public token there: the editor sends it the current draft.

## Options

| Option                                  | Type                            | Default        | What it does                                                                                                                                           |
| --------------------------------------- | ------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `origin`                                | `string`                        | required       | Address of your Localess instance, with protocol: `https://my-localess.web.app`                                                                        |
| `spaceId`                               | `string`                        | required       | The space's id, from its settings                                                                                                                      |
| `token`                                 | `string`                        | required       | A Public token (`pub_…`) or a Preview token (`prv_…`) (above)                                                                                          |
| `dangerouslyAllowPreviewTokenInBrowser` | `boolean`                       | `false`        | Accept a Preview token in a browser, with a warning: only on a site that only editors can open (above)                                                 |
| `version`                               | `'draft'`                       | published      | Read drafts by default (needs a Preview token). Each call can override it                                                                              |
| `debug`                                 | `boolean`                       | `false`        | Log the options (token hidden), each response status, retries and cache hits to the console                                                            |
| `cacheTTL`                              | `number \| false`               | `300`          | Lifetime of cached responses in **seconds**; `false` turns the cache off (`docs/caching.md`)                                                           |
| `cache`                                 | `ICache<unknown>`               |                | Your own cache; `cacheTTL` is then ignored (`docs/caching.md`)                                                                                         |
| `fetchInit`                             | `LocalessFetchInit`             |                | Framework `fetch` options, such as Next.js `next: { revalidate, tags }`, on every request; such a request skips the client's cache (`docs/caching.md`) |
| `timeoutMs`                             | `number \| false`               | `15000`        | Time limit of each attempt, in milliseconds; `false` waits indefinitely (`docs/errors.md`)                                                             |
| `retry`                                 | `LocalessRetryOptions \| false` | 3 attempts     | Retries of failed requests; `false` turns them off (`docs/errors.md`)                                                                                  |
| `fetch`                                 | `typeof fetch`                  | global `fetch` | A replacement `fetch`, for instrumentation, tests or a custom runtime                                                                                  |

## The configuration message of a framework package

`logLocalessConfig(config, log?)` prints how a framework package is set up: each setting, whether it is on, off or at its default, and a `⚠`
on a likely mistake. This package's `localessClient()` does not call it. Without `token` it leaves out the client's rows, and without
`components` the rows about rendering. It prints a token's type, never its value, and the same text once per process or page load. Without
`log` it prints to the console, in development or with `debug: true` only; with `log`, such as a build tool's logger, it always prints.

## A preview deployment

The site the Visual Editor opens, or a staging site that shows unpublished changes, reads drafts and must see every edit at once:

```typescript
const isPreview = process.env.LOCALESS_PREVIEW === 'true';

export const client = localessClient({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!, // a Preview token on the preview deployment
  version: isPreview ? 'draft' : undefined,
  cacheTTL: isPreview ? false : 300,
});
```

With a CDN in front of Localess, also set the token's Cache TTL to `0` (`docs/caching.md`).

Switch on a variable of your own, not `NODE_ENV`: a deployed preview is a production build. A single call can read the other version with
`{ version: 'published' }` or `{ version: 'draft' }`.

## Type your content

`Content<T>.data` is typed by the generic you pass to the fetching method. Without one, `data` has only the `_id` and `_schema` every block
has, and `content.data.title` does not compile.

Two ways to get the types:

- Schemas modelled in the Localess app: `npx @localess/cli login`, then `npx @localess/cli type generate`, which writes
  `.localess/localess.d.ts`.
- Schemas written in code with `@localess/schema`: `InferContent<typeof Page, typeof config>`, with no generated file.

```typescript
import type { Page } from './.localess/localess';

const content = await client.getContentBySlug<Page>('home');
content.data?.title;
```
