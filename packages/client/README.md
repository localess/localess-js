<br/>
<br/>
<img src="https://github.com/Lessify/localess/wiki/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

----

# Localess JavaScript / TypeScript Client SDK

The `@localess/client` package is the core JavaScript/TypeScript SDK for the [Localess](https://github.com/localess/localess) headless CMS platform. It provides a type-safe API client for fetching content, translations, and assets, along with Visual Editor integration utilities.

> **⚠️ Security Notice:**
> This SDK is designed for **server-side use only**. Never import this package in browser/client-side code.
> A **secret** API token must never be exposed client-side. Localess also issues **public tokens** (read-only, published content and translations only) that are safe to use in the browser — but only through a framework package's client-side primitives (currently `@localess/react`, `@localess/angular`, `@localess/vue`, and `@localess/svelte`), never by importing `@localess/client` directly in the browser. See [ADR 001](../../docs/decisions/001-server-side-only.md).
> In React applications, always fetch data server-side (e.g., Next.js Server Components, API routes, or server-side rendering).

The data-model types this package returns (`Content`, `ContentAsset`, `ContentLink`, `Locale`, `Space`, `Translations`, …) are defined in [`@localess/model`](../model) and re-exported here, so `import type { Content } from '@localess/client'` keeps working.

## Requirements

- Node.js >= 24.0.0

## Installation

```bash
# npm
npm install @localess/client

# yarn
yarn add @localess/client

# pnpm
pnpm add @localess/client
```

---

## Getting Started

### Initializing the Client

```ts
import { localessClient } from "@localess/client";

const client = localessClient({
  origin: 'https://my-localess.web.app', // Fully qualified domain with protocol
  spaceId: 'YOUR_SPACE_ID',              // Found in Localess Space settings
  token: 'YOUR_API_TOKEN',               // Found in Localess Space settings (keep secret!)
});
```

### Client Options

| Option            | Type              | Required | Default       | Description                                                                                                                                                                                                 |
|-------------------|-------------------|----------|---------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `origin`          | `string`          | ✅        | —             | Fully qualified domain with protocol (e.g., `https://my-localess.web.app`)                                                                                                                                  |
| `spaceId`         | `string`          | ✅        | —             | Localess Space ID, found in Space settings                                                                                                                                                                  |
| `token`           | `string`          | ✅        | —             | Localess API token, found in Space settings                                                                                                                                                                 |
| `version`         | `'draft'`         | ❌        | `'published'` | Default content version to fetch                                                                                                                                                                            |
| `debug`           | `boolean`         | ❌        | `false`       | Enable debug logging                                                                                                                                                                                        |
| `cacheTTL`        | `number \| false` | ❌        | `300`         | Cache TTL in **seconds** (default: 5 minutes). Set `false` to disable caching entirely                                                                                                                      |
| `timeoutMs`       | `number \| false` | ❌        | `15000`       | Per-attempt request timeout in milliseconds; `false` waits indefinitely |
| `retry`           | `LocalessRetryOptions \| false` | ❌ | `{ attempts: 3, baseDelayMs: 300, maxDelayMs: 5000 }` | Retry policy for network failures and `retryStatuses` (default `[408, 429, 500, 502, 503, 504]`); `false` disables |
| `fetch`           | `typeof fetch`    | ❌        | global `fetch` | Replacement `fetch` implementation (instrumentation, tests, custom runtimes) |
| `cache`           | `ICache<unknown>` | ❌        | —             | Custom cache (methods may return promises; `get` returning `undefined` or `null` is a miss); when set, `cacheTTL` is ignored |
| `fetchInit`       | `LocalessFetchInit` | ❌      | —             | Framework `fetch` options (`next`, `cache`) merged into every request; a request carrying them bypasses the client cache, and `next` without `tags` gets generated cache tags (`localessCacheTags`) |

---

## Fetching Content

### `getContentBySlug<T>(slug, params?)`

Fetch a content document by its slug path. Supports generic typing for full type safety.

```ts
// Basic usage
const content = await client.getContentBySlug('docs/overview');

// With type safety (requires generated types from @localess/cli)
import type { Page } from './.localess/localess';

const content = await client.getContentBySlug<Page>('home', {
  locale: 'en',
  resolveReference: true,
  resolveLink: true,
  resolveAsset: true,
});
```

### `getContentById<T>(id, params?)`

Fetch a content document by its unique ID. Accepts the same parameters as `getContentBySlug`.

```ts
const content = await client.getContentById<Page>('FRnIT7CUABoRCdSVVGGs', {
  locale: 'de',
  version: 'draft',
});
```

### Content Fetch Parameters

| Parameter          | Type       | Default        | Description                                   |
|--------------------|------------|----------------|-----------------------------------------------|
| `version`          | `'draft' \| 'published'` | Client default | Override the client's content version, either way |
| `locale`           | `string`   | —              | ISO 639-1 locale code (e.g., `'en'`, `'de'`)  |
| `resolveReference` | `boolean`  | `false`        | Resolve content references inline             |
| `resolveLink`      | `boolean`  | `false`        | Resolve content links inline                  |
| `resolveAsset`     | `boolean`  | `false`        | Resolve content assets inline                 |
| `fetchInit`        | `LocalessFetchInit` | —     | Per-call framework `fetch` options, merged over the client's |
| `signal`           | `AbortSignal` | —           | Abort this request (never retried; rejects with `LocalessNetworkError`, `aborted: true`, no error box) |

`getLinks` and `getTranslations` params also accept `fetchInit` and `signal`.

---

## Fetching Content Links

### `getLinks(params?)`

Fetch all content links from the space, optionally filtered by type or parent.

```ts
// Fetch all links
const links = await client.getLinks();

// Fetch only documents under a specific parent
const legalLinks = await client.getLinks({
  kind: 'document',
  parentSlug: 'legal',
  excludeChildren: false,
});
```

| Parameter         | Type                     | Description                                         |
|-------------------|--------------------------|-----------------------------------------------------|
| `kind`            | `'document' \| 'folder'` | Filter results by content kind                      |
| `parentSlug`      | `string`                 | Filter by parent slug (e.g., `'legal/policy'`)      |
| `version`         | `'draft' \| 'published'` | `'draft'`: every document, published or not (Preview token); `'published'`: published documents only. Overrides the client's `version` either way |
| `excludeChildren` | `boolean`                | When `true`, excludes nested sub-slugs from results |

---

## Fetching Translations

### `getTranslations(locale, params?)`

Fetch all translations for a given locale. Returns a flat key-value map.

```ts
const translations = await client.getTranslations('en');
// { "common.submit": "Submit", "nav.home": "Home", ... }

// Draft translations (overrides the client-level version for this call)
const draft = await client.getTranslations('en', { version: 'draft' });
```

| Parameter | Type      | Default        | Description                                       |
|-----------|-----------|----------------|---------------------------------------------------|
| `version` | `'draft' \| 'published'` | Client default | Override the client's translation version, either way |

---

## Error Handling

`getLinks`, `getContentBySlug`, `getContentById`, and `getTranslations` reject instead of returning empty data when the request fails.

- A non-2xx HTTP response rejects with a `LocalessApiError`, which exposes `status`, `statusText`, `url` (with the token redacted), `body` (the API's parsed response body, if any — object, string, or `undefined`), and `hint` (a status-specific explanation, e.g. for 401/403/404/429/5xx; on 401/403 it links to the space's token settings page, and any `message`/`status`/`code`/`details` fields in the response body are folded in), plus `attempts` (requests issued before giving up).
- A 2xx response whose body is not JSON (an `origin` pointing at your site, or a proxy answering with a page) also rejects with a `LocalessApiError`: `body` holds the text received, and `hint` says to check `origin`. A body that fails while it is read is retried like a failed request, then rejects with a `LocalessNetworkError`.
- A request that never reached the API (DNS failure, connection refused, etc.) rejects with a `LocalessNetworkError`, exposing `origin`, `url` (redacted), `hint`, `cause` (the underlying error), and `attempts`.
- Both are also logged via `console.error` as a boxed, human-readable summary before being thrown.

```ts
import { LocalessApiError, LocalessNetworkError, localessClient } from "@localess/client";

try {
  const content = await client.getContentBySlug('home');
} catch (error) {
  if (error instanceof LocalessApiError) {
    console.error(`Localess request failed: ${error.status} ${error.statusText} — ${error.hint}`);
  } else if (error instanceof LocalessNetworkError) {
    console.error(`Could not reach ${error.origin} — ${error.hint}`);
  } else {
    throw error;
  }
}
```

---

## Assets

### `assetLink(asset, params?)`

Generate a fully qualified URL for a content asset: `{origin}/api/cdn/v1/spaces/{spaceId}/assets/{uri}`, with optional image transform parameters appended as a query string.

```ts
import { localessClient } from "@localess/client";

const client = localessClient({ origin, spaceId, token });

// From a ContentAsset object
const url = client.assetLink(content.data.image);

// From an asset id (a UUID, not the file name)
const url = client.assetLink('0193a5b2-7c1e-7d4a-9f3e-2b8c6d1e4f5a');

// With transform params
const thumb = client.assetLink(content.data.image, { w: 800, h: 600, f: 'webp', q: 90 });
// .../assets/{uri}?w=800&h=600&q=90&f=webp
```

### `assetOriginalLink(asset)` and `assetDownloadLink(asset)`

`assetLink` always returns a **rendition** — a still raster is re-encoded at its format's default quality even when you pass no transform parameters. These two serve the uploaded bytes untouched, and neither accepts transform parameters (passing one is rejected with a `400`):

```ts
// Served inline — archival, print, downstream processing
const original = client.assetOriginalLink(content.data.file);
// .../assets/{uri}/original

// Served as an attachment, so the browser saves rather than displays
const download = client.assetDownloadLink(content.data.file);
// .../assets/{uri}/download
```

`assetDownloadLink` carries a non-ASCII asset name in an RFC 5987 `filename*` parameter with an ASCII-safe fallback, so an asset named in Cyrillic or CJK saves under its real name.

> **Removed in v4.** `assetLink(asset, { download: true })` no longer works — the parameter is dropped from the query string. Use `assetDownloadLink(asset)`.

#### `AssetTransformParams`

| Param       | Type                                  | Description                                                                                   |
|-------------|---------------------------------------|-----------------------------------------------------------------------------------------------|
| `w`         | `number`                              | Target width in pixels. With `h` → governed by `fit`; without → scale proportionally          |
| `h`         | `number`                              | Target height in pixels. With `w` → governed by `fit`; without → scale proportionally         |
| `q`         | `number` (1–100)                      | Output quality. Omit it and each encoder uses its own default (JPEG/WebP 80, AVIF 50); ignored for PNG |
| `f`         | `'webp' \| 'jpeg' \| 'png' \| 'avif'` | Convert to this output format                                                                 |
| `fit`       | `'cover' \| 'contain' \| 'inside' \| 'outside' \| 'fill'` | Fit mode, applied only when **both** `w` and `h` are set. API default is `cover` (crops); `inside` shrinks to fit |
| `thumbnail` | `boolean`                             | Extract the first frame of animated WebP/GIF, or a video frame via FFmpeg, before resizing    |

The standalone `buildAssetQueryString(params)` helper that produces this query string is also exported.

---

## Visual Editor Integration

> **Deprecated here.** `loadLocalessSync`, `localessEditable`, `localessEditableField`, `isBrowser`/`isServer`/`isIframe` and the sync event types now live in [`@localess/live-preview`](../live-preview); `@localess/client` re-exports them only for back-compat and will remove them in a future major. `syncScriptUrl()` stays on the client.

### `loadLocalessSync(origin)`

Injects the Localess Visual Editor sync script (`{origin}/scripts/sync-v1.js`) into the document `<head>`. This enables live-editing capabilities when your site is opened inside the Localess Visual Editor.

Returns a `Promise<void>` that resolves once the script has loaded (or rejects if it fails to load). It resolves immediately, without injecting anything, on the server, when the page is not inside an iframe (with a `console.warn`), or when `window.localess` already exists. Concurrent calls share a single promise.

```ts
import { loadLocalessSync } from "@localess/live-preview";

await loadLocalessSync('https://my-localess.web.app');
```

### `syncScriptUrl()`

Returns the URL of the Localess sync script, useful for manual script injection.

```ts
const scriptUrl = client.syncScriptUrl();
```

### Marking Editable Content

Use these helpers to add Localess editable attributes to your HTML elements, enabling element selection and highlighting in the Visual Editor.

#### `localessEditable(content)`

Marks a content block as editable.

```ts
import { localessEditable } from "@localess/live-preview";

// Returns: { 'data-ll-id': '...', 'data-ll-schema': '...' }
<section {...localessEditable(content.data)}>...</section>
```

#### `localessEditableField<T>(fieldName)`

Marks a specific field within a content block as editable, with type-safe field name inference.

```ts
import { localessEditableField } from "@localess/live-preview";

// Returns: { 'data-ll-field': 'title' }
<h1 {...localessEditableField<MyPage>('title')}>...</h1>
```

---

## Listening to Visual Editor Events

When your application is loaded inside the Localess Visual Editor, you can subscribe to editing events via `window.localess`.

```ts
// `content` is the Content object fetched for this page
if (window.localess) {
  // Subscribe to a single event — `event` is typed to that event's variant, no narrowing needed
  window.localess.on('change', (event) => {
    if (event.documentId === content.id) setPageData(event.data);
  });

  // Subscribe to multiple events — `event` is narrowed to the union of those variants
  window.localess.on(['input', 'change'], (event) => {
    if (event.documentId === content.id) setPageData(event.data);
  });

  // Shorthand for on(['input', 'change'], ...)
  window.localess.onChange((event) => {
    if (event.documentId === content.id) setPageData(event.data);
  });
}
```

The `LocalessSync` interface (`on`, `onChange`) and the event types (`EventToApp`, `EventToAppOf`, `EventToAppType`, `EventCallback`) are re-exported (deprecated) from `@localess/live-preview`, which declares `Window.localess` globally. `on()` and `onChange()` return a function that removes the subscription; `off(event, callback)` removes one directly. Framework SDKs filter for you: `localessSyncOnDocument(documentId, callback)` (React, Vue, Svelte) or `LocalessSyncService.onDocument` (Angular) calls back with one document's edited data.

### Available Event Types

| Event         | Payload                                              | Description                                                                  |
|---------------|------------------------------------------------------|------------------------------------------------------------------------------|
| `input`       | `{ type: 'input', documentId: string, data: any }`   | Fired while a field is being edited (real-time)                              |
| `change`      | `{ type: 'change', documentId: string, data: any }`  | Fired after a field value is confirmed                                       |
| `save`        | `{ type: 'save', documentId: string }`               | Fired when content is saved                                                  |
| `publish`     | `{ type: 'publish', documentId: string }`            | Fired when content is published                                              |
| `unpublish`   | `{ type: 'unpublish', documentId: string }`          | Fired when content is unpublished                                            |
| `pong`        | `{ type: 'pong' }`                                   | Heartbeat response from the editor                                           |
| `enterSchema` | `{ type: 'enterSchema', id, schema, field?, root? }` | Fired when entering a schema element; `root` is `true` for the document root |
| `hoverSchema` | `{ type: 'hoverSchema', id, schema, field? }`        | Fired when hovering over a schema element                                    |
| `leaveSchema` | `{ type: 'leaveSchema' }`                            | Fired when leaving a schema element                                          |

`documentId` is the `id` of the `Content` being edited (as returned by the Localess API). A page that renders several documents receives every document's events, so custom handlers should compare `event.documentId` to their content's `id` before applying `event.data`.

---

## Caching

All API responses are cached by default using an in-memory TTL cache. You can configure caching when initializing the client.

```ts
// Default: 5-minute in-memory TTL cache
const client = localessClient({ origin, spaceId, token });

// Custom TTL (e.g., 10 minutes)
const client = localessClient({ origin, spaceId, token, cacheTTL: 600 });

// Disable caching entirely (recommended for draft/preview mode)
const client = localessClient({ origin, spaceId, token, cacheTTL: false });
```

The default cache holds at most 1,000 responses: storing one drops the expired entries and, over that cap, the oldest, so a server that sees many distinct requests (every locale or slug a visitor types) keeps a bounded cache. For another cap, pass `cache: new TTLCache(ttlMs, maxEntries)`.

The cache key is the request URL with the `token` param removed and the remaining params sorted. The cache implementations backing this option — `TTLCache` (default), `NoCache` (used for `cacheTTL: false`), and a plain `Cache` — plus the `ICache` interface are exported.

> **Note:** The cache is in-memory and instance-bound. In multi-process deployments (e.g. Next.js parallel build workers), each process has its own independent cache. → [ADR 003](../../docs/decisions/003-ttl-cache-design.md)

---

## Type Reference

All types below are defined in `@localess/model` and re-exported unchanged by `@localess/client`.

### `Content<T>`

```ts
type Content<T extends ContentData> = ContentMetadata & {
  kind: 'document';         // Content endpoints serve documents only; folders appear only in Links
  locale: string;           // Locale actually served, after any fallback
  data?: T;
  links?: Links;            // Populated when resolveLink: true
  references?: References; // Populated when resolveReference: true
  assets?: Assets;          // Populated when resolveAsset: true
};
```

### `ContentMetadata`

```ts
type ContentMetadata = {
  id: string;
  name: string;
  kind: 'folder' | 'document';
  slug: string;
  fullSlug: string;
  parentSlug: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
};
```

### `ContentData`

Base type for all content schema data objects: only what Localess adds to every block. Your schema's fields come from your own type, generated by `localess type generate` (or inferred by `@localess/schema`), passed as the generic: `getContentBySlug<Page>('home')`.

```ts
type ContentDataSchema = {
  _id: string;
  _schema: string;
};

type ContentData = ContentDataSchema;
```

Without a generic, `content.data.title` does not compile (`Property 'title' does not exist on type 'ContentDataSchema'`). `ContentDataField` is the union of values a field can hold (a string, a number, a `ContentLink`, a nested `ContentData`, …), for code that inspects fields without knowing the schema.

### `ContentAsset`

```ts
type ContentAsset = {
  kind: 'asset';
  uri: string;
};
```

### `ContentLink`

```ts
type ContentLink = {
  kind: 'link';
  type: 'url' | 'content';
  target: '_blank' | '_self';
  uri: string;
};
```

### `ContentReference`

```ts
type ContentReference = {
  kind: 'reference';
  uri: string;
};
```

### `ContentRichText`

A rich text field value as Localess stores it (TipTap JSON): a `doc` node down to `text` nodes. Render it with your framework package's rich text component, or `@localess/richtext`, which has the exact node set.

```ts
type ContentRichText = {
  type: string; // 'doc' for a field value, then 'paragraph', 'heading', 'text', …
  content?: ContentRichText[];
  text?: string; // of a 'text' node
  marks?: ContentRichTextMark[]; // of a 'text' node
  attrs?: Record<string, string | number | boolean | null | undefined>;
  kind?: never; // never set: a link, asset or reference value is not rich text
};
type ContentRichTextMark = { type: string; attrs?: Record<string, string | number | boolean | null | undefined> }; // 'bold', 'link' (attrs.href), …
```

### `Links`

A key-value map of content IDs to `ContentMetadata` objects.

### `References`

A key-value map of reference IDs to `Content` objects.

### `Assets` / `AssetMetadata`

A key-value map of asset IDs to `AssetMetadata` objects (populated when `resolveAsset: true`).

A lookup in any of the three maps can miss: the target was deleted, is not published, or was not
resolved. The types still say every lookup succeeds, so
`references[uri].data` compiles and then throws on a missing key. Check the result
(`references?.[uri]?.data`), or turn on `noUncheckedIndexedAccess` in your `tsconfig.json`: a lookup
then types as `Content | undefined`, while `Object.values`/`Object.entries` stay non-optional. The
option applies to every index lookup in your project, arrays included.

```ts
type AssetMetadata = {
  id: string;
  name: string;
  extension: string;
  type: string;
  alt?: string;
  width?: number;    // px, EXIF orientation applied
  height?: number;
  size: number;      // bytes
  duration?: number; // whole seconds, video/animated images
};
```

### `Translations`

A key-value map of translation keys to translated string values.

### `Locale` / `Space`

```ts
type Locale = {
  id: string;
  name: string;
};

type Space = {
  id: string;
  name: string;
  locales: Locale[];
  defaultLocale: Locale;
  createdAt: string;
  updatedAt: string;
};
```

`@localess/model`'s schema wire types (`SchemaExport`, `SchemaField`, `SchemaFieldKind`, …) are re-exported too; see [`docs/model.md`](../../docs/model.md).

---

## Utility Functions

| Function                          | Returns   | Description                                                                                                                                    |
|-----------------------------------|-----------|------------------------------------------------------------------------------------------------------------------------------------------------|
| `isBrowser()`                     | `boolean` | Returns `true` if code is running in a browser environment                                                                                     |
| `isServer()`                      | `boolean` | Returns `true` if code is running in a server/Node.js environment                                                                              |
| `isIframe()`                      | `boolean` | Returns `true` if the page is rendered inside an iframe                                                                                        |
| `findLink(links, link)`           | `string`  | Resolves a `ContentLink` to an href: `'/' + fullSlug` looked up in a `Links` map for `type: 'content'` (`'/not-found'` if absent), the raw `uri` for `type: 'url'` (`'#'` for a `javascript:`, `data:` or `vbscript:` URL, which would run script) |
| `buildAssetQueryString(params?)`  | `string`  | Serialises `AssetTransformParams` into the query string used by `assetLink` (`''` when no params)                                              |

---

## AI Coding Agents

This package ships a [`SKILL.md`](./SKILL.md) file with its API for AI coding agents. Agents do not search `node_modules` on their own: in your project, run `npx @localess/cli agents-md`, which points your `AGENTS.md` at the agent docs of every `@localess/*` package you use.

---

## License

[MIT](../../LICENSE)
