# Fetching content

Every method below is on the client `localessClient()` returns (`docs/setup.md`). Each throws on failure rather than returning empty data
(`docs/errors.md`).

## A document by slug or id

```typescript
import type { Page } from './.localess/localess';

const content = await client.getContentBySlug<Page>('blog/hello-world', {
  locale: 'en',
  resolveLink: true,
});

const same = await client.getContentById<Page>('0199a3f2-7c1e-7b52-9d4e-3f6a8b2c5d10', { locale: 'de' });
```

The slug is the document's full slug, folders included, with no locale prefix and **no leading or trailing `/`**: a slug with an empty, `.`
or `..` segment (`/home`, `blog/`, `a//b`) throws a `LocalessApiError` of status `404` without a request. Strip the slashes from a router
path first. A slug taken from a visitor's URL is otherwise safe to pass: each segment is URL-encoded, so it cannot add query parameters.

A document that does not exist, or has no published version when you read published content, throws a `LocalessApiError` with
`status === 404`. Browsers and CDNs keep that answer for 10 minutes (`docs/caching.md`):

```typescript
import { LocalessApiError } from '@localess/client';

try {
  return await client.getContentBySlug<Page>(slug, { locale });
} catch (error) {
  if (error instanceof LocalessApiError && error.status === 404) return notFound();
  throw error;
}
```

### What comes back

`Content<T>`: the document's metadata (`id`, `name`, `slug`, `fullSlug`, `parentSlug`, `createdAt`, `updatedAt`, and `publishedAt` when you
read published content), the `locale` actually served (after any fallback), `data` of type `T`, and the three maps below when you asked for
them.

**A locale the space does not have is not an error:** Localess serves the default locale, with status 200. So does a locale added to the
space after the document was last published, until it is published again. A translatable field left empty in a locale has the default
locale's value. If the locale comes from a URL, check it against your own list and answer 404 for any other, or `/xx/about` shows a real
page. The client does not list a space's locales.

### `ContentFetchParams`

| Parameter          | Type                     | Default             | What it does                                                               |
| ------------------ | ------------------------ | ------------------- | -------------------------------------------------------------------------- |
| `locale`           | `string`                 | the space's default | Locale code to read, such as `'en'`                                        |
| `version`          | `'draft' \| 'published'` | the client's        | Read drafts (Preview token) or published content for this call             |
| `resolveLink`      | `boolean`                | `false`             | Fill `content.links` with the documents its link fields point to           |
| `resolveReference` | `boolean`                | `false`             | Fill `content.references` with the documents its reference fields point to |
| `resolveAsset`     | `boolean`                | `false`             | Fill `content.assets` with metadata of the assets it uses                  |
| `fetchInit`        | `LocalessFetchInit`      |                     | Framework `fetch` options for this call (`docs/caching.md`)                |
| `signal`           | `AbortSignal`            |                     | Cancels the call (`docs/errors.md`)                                        |

## Links, references and assets

A field that points elsewhere holds an id, not the target: `{ kind: 'link', type: 'content', uri }`, `{ kind: 'reference', uri }`,
`{ kind: 'asset', uri }`. The three `resolve*` flags fill maps keyed by those ids:

| Flag               | Map                                 | Each value                                                                                     |
| ------------------ | ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| `resolveLink`      | `content.links` (`Links`)           | `ContentMetadata`: id, name, kind, slugs, timestamps; no `data`                                |
| `resolveReference` | `content.references` (`References`) | the referenced document: metadata, `locale` and `data`                                         |
| `resolveAsset`     | `content.assets` (`Assets`)         | `AssetMetadata`: id, name, extension, type, `alt`, size, and width, height or duration; no URL |

A map you asked for is always there, `{}` when the document points to nothing; one you did not ask for is `undefined`.

What they do not do:

- **One level only.** A referenced document comes without `references`, `links` or `assets` of its own, although its type (`Content`) allows
  them. To go further, read the `uri` in its `data` and fetch that document yourself.
- **All or nothing.** Every id the document uses is resolved; you cannot pick fields, and there is no depth option.
- **A missing target is left out without an error:** one that was deleted, or that is not published when you read published content. A
  reference is also left out when it has no published version in the locale you read, such as a locale added to the space since: there is no
  fallback to the default locale. Check each lookup: `findReference` and `findAsset` (below, and `docs/assets.md`) return `undefined` for
  it. The map types say every lookup succeeds; `noUncheckedIndexedAccess` in `tsconfig.json` makes an index lookup `T | undefined` while
  `Object.values` stays non-optional.

## Read a referenced document: `findReference`

```typescript
import { findReference } from '@localess/client';

const content = await client.getContentBySlug<Article>('blog/hello-world', { resolveReference: true });
const author = findReference<Author>(content.references, content.data?.author)?.data;
```

`findReference<T>(references, reference)` returns the referenced `Content<T>`, or `undefined` when the field is empty, `references` is
missing, or it does not hold the document.

`resolveAsset` returns no URL: build one with `assetLink` (`docs/assets.md`).

## Resolve a link to an href: `findLink`

`findLink`, `findReference` and `findAsset` are defined in `@localess/model`; this package re-exports them, as every framework package does.

```typescript
import { findLink } from '@localess/client';

const content = await client.getContentBySlug<Page>('home', { resolveLink: true });
const href = findLink(content.links, content.data!.cta);
```

| `link.type` | Returns                                                                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'content'` | `'/' + links[uri].fullSlug`; `'/not-found'` when the target is not in `links` or `links` is `undefined`; `'#'` when it has no `uri` (an empty field) |
| `'url'`     | the `uri` as written; `'#'` when it is missing, or a `javascript:`, `data:` or `vbscript:` URL, which would run script                               |

The path has no locale prefix. When your URLs start with the locale, add it to links whose `type` is `'content'` only: a `url` link and
`'#'` stay as they are. Use `link.target` (`'_blank'` or `'_self'`) for the anchor's `target`. Without `resolveLink: true` every content
link resolves to `'/not-found'`.

## Links of the whole space: `getLinks`

Every folder and document of the space as `Links`, a map of id to `ContentMetadata`, for navigation, sitemaps, or the list of pages to
prerender.

```typescript
const pages = await client.getLinks({ kind: 'document' });
const slugs = Object.values(pages).map(page => page.fullSlug);

const legal = await client.getLinks({ parentSlug: 'legal', excludeChildren: true });
```

For a menu: `name` is the document's name in Localess, the same in every locale, and the map has no order you can rely on. Sort it yourself,
and take a translated label from the document or from `getTranslations`. A folder has a `fullSlug`, but no page.

| Parameter             | Type                     | What it does                                                                                                               |
| --------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `kind`                | `'document' \| 'folder'` | Only documents, or only folders; both when omitted                                                                         |
| `parentSlug`          | `string`                 | Only what lies under this slug, such as `'legal/policy'`                                                                   |
| `excludeChildren`     | `boolean`                | With `parentSlug`: only its direct children, not deeper levels. Without it: only what lies at the root of the space        |
| `version`             | `'draft' \| 'published'` | Published (the default): every folder and the published documents. Draft (Preview token): every document, published or not |
| `fetchInit`, `signal` |                          | As for content                                                                                                             |

## Translations: `getTranslations`

A flat map of translation key to text in one locale.

- **It throws a `404` until the space's translations are published for the first time.** Catch it (`LocalessApiError`, `status === 404`) and
  use `{}` if the site must render without them.
- **An unknown locale gets the default locale's texts**, with no error and nothing in the answer that says so. Check the locale first.
- **A key without a text in that locale has the default locale's text.** A key with no text in either is not in the map.

```typescript
const t = await client.getTranslations('en');
t['common.submit']; // 'Submit'

const draft = await client.getTranslations('en', { version: 'draft' });
```

`TranslationFetchParams` takes `version`, `fetchInit` and `signal`.
