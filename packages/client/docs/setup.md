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

## Server-side only

Import `@localess/client` only in code that runs on a server or at build time: API routes, server loaders, Server Components,
static-generation scripts, webhook handlers. A file that reaches the browser bundle must not import it, because the token travels with every
request. Browser code reads Localess through a framework package's client-side API, with a Public token.

## Tokens

Create tokens in the space's settings in Localess, under Tokens.

| Token      | Starts with | Reads                                                             | Use it                                                             |
| ---------- | ----------- | ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| Public     | `pub_`      | published content and translations                                | on the server; a framework package may also send it to the browser |
| Preview    | `prv_`      | drafts as well (`version: 'draft'`), and powers the Visual Editor | on the server only                                                 |
| Management | `mgt_`      | nothing through this SDK: it is for the Management API            | with `@localess/cli`                                               |

`localessClient()` checks the prefix when it is created, and throws an `Error` naming the fix, before any request, for:

- a Management token (`mgt_…`), anywhere;
- a value without a `pub_` or `prv_` prefix, such as a token from before Localess 5.0.0, which no longer works;
- a Preview token (`prv_…`) in the browser (`typeof window` is defined there), as every visitor can read what browser code holds;
- `version: 'draft'` with a Public token, which reads published content only.

**A Preview token in the browser, on purpose.** A deployment that is not public, such as an internal preview site behind a login or a VPN,
may need drafts in browser code. `dangerouslyAllowPreviewTokenInBrowser: true` lets a Preview token run there instead of throwing, and the
client logs a warning once. Every visitor can still read the token and use it to read every draft of the space, so never set it on a public
site. It changes nothing else: the other three cases still throw.

A framework package runs the same check through `localessTokenProblem(token, { runtime, version, dangerouslyAllowPreviewTokenInBrowser })`,
which returns the problem or `undefined`, and `localessTokenWarning(token, options)`, which returns the warning for an allowed Preview token
in the browser or `undefined`; `localessTokenType(token)` returns `'public'`, `'preview'`, `'management'` or `undefined`. Only the prefix is
read: whether a token exists, and what it may do, is the API's to say.

A request a token may not make fails with a `LocalessApiError` of status `401` or `403`, whose `hint` names the token type it needs and
links to the space's token settings (`docs/errors.md`).

Keep the values in environment variables:

```bash
LOCALESS_ORIGIN=https://my-localess.web.app
LOCALESS_SPACE_ID=your-space-id
LOCALESS_TOKEN=your-api-token
```

## Create the client

```typescript
import { localessClient } from '@localess/client';

export const client = localessClient({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_TOKEN!,
});
```

Create it once per token, in a module of its own, and import it where you fetch: the cache belongs to the instance, so a client created per
request never hits it.

## Options

| Option                                  | Type                            | Default        | What it does                                                                                                                                           |
| --------------------------------------- | ------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `origin`                                | `string`                        | required       | Address of your Localess instance, with protocol: `https://my-localess.web.app`                                                                        |
| `spaceId`                               | `string`                        | required       | The space's id, from its settings                                                                                                                      |
| `token`                                 | `string`                        | required       | A Public token (`pub_…`), or on a server a Preview token (`prv_…`): checked when the client is created (above)                                         |
| `dangerouslyAllowPreviewTokenInBrowser` | `boolean`                       | `false`        | Lets a Preview token run in the browser, with a warning, for a deployment that is not public (above)                                                   |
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
on a likely mistake. `localessClient()` does not call it. It prints a token's type, never its value, and the same text once per process or
page load. Without `log` it prints to the console, in development or with `debug: true` only; with `log`, such as a build tool's logger, it
always prints.

## A preview deployment

The site the Visual Editor opens, or a staging site that shows unpublished changes, reads drafts and must see every edit at once:

```typescript
const isPreview = process.env.LOCALESS_PREVIEW === 'true';

export const client = localessClient({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_TOKEN!, // a Preview token on the preview deployment
  version: isPreview ? 'draft' : undefined,
  cacheTTL: isPreview ? false : 300,
});
```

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
