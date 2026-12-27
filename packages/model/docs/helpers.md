# Content helpers

A link, reference or asset field holds only a `uri`. Fetch with `resolveLink: true`, `resolveReference: true` or `resolveAsset: true`, and
the response carries the `links`, `references` and `assets` maps (`docs/content.md`) that these helpers read. They are pure functions with
no I/O, and, with `schemaTypeName` (below), the package's only runtime code. Every framework package and `@localess/client` re-export them:
import them from the package you already use.

```typescript
import { findAsset, findLink, findReference } from '@localess/model';

const href = findLink(content.links, data.cta); // '/about', a URL, '/not-found' or '#'
const author = findReference<Author>(content.references, data.author); // Content<Author> | undefined
const image = findAsset(content.assets, data.image); // AssetMetadata | undefined
```

## `findLink(links, link)`

```typescript
findLink(links: Links | undefined, link: ContentLink | undefined): string
```

| `link.type`                                                            | Returns                                                                                                                                                                                              |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'content'`                                                            | `'/'` and the linked document's `fullSlug`, such as `'/blog/hello'`; `'/not-found'` when `links` does not hold it (deleted, unpublished, or `resolveLink` not asked for); `'#'` when it has no `uri` |
| `'url'`                                                                | the URL as the editor typed it; `'#'` when it is missing or would run script (`javascript:`, `data:`, `vbscript:`, also with whitespace or control characters mixed in)                              |
| anything else (a type added by a newer Localess, or malformed content) | `'#'`                                                                                                                                                                                                |

An empty field gives `'#'`, so `href` always gets a string: one left out (`undefined`), and one the editor stores with no target
(`{ kind: 'link', type, target, uri: null }`, of either type). To render no link for an empty field, check its `uri`:
`data.cta?.uri && <a href={findLink(content.links, data.cta)}>…</a>`.

The href is a path from the site root. A site that serves a locale under a prefix (`/de/blog/hello`) adds it itself. Open the link where the
editor asked with `target={data.cta.target}`.

## `findReference<T>(references, reference)`

```typescript
findReference<T extends ContentData = ContentData>(
  references: References | undefined,
  reference: ContentReference | undefined,
): Content<T> | undefined
```

The referenced document, typed `Content<T>`, or `undefined` when the field is empty, `references` is missing, or the map does not hold it.
For a `references` field, map over the list and drop the misses:

```typescript
const authors = (data.authors ?? [])
  .map(reference => findReference<Author>(content.references, reference))
  .filter(author => author !== undefined);
```

## `findAsset(assets, asset)`

```typescript
findAsset(assets: Assets | undefined, asset: ContentAsset | undefined): AssetMetadata | undefined
```

The asset's metadata (`docs/assets.md`), or `undefined` when the field is empty, `assets` is missing, or the map does not hold it. Build the
asset's URL with your framework package's or the client's asset helper; this one only reads the metadata, for the `alt` text, the dimensions
or the size.

## How they look up

Each checks the map with `Object.hasOwn`, so a `uri` such as `toString` misses instead of returning a member of `Object.prototype`. None of
them throws for a missing map or key.

## `schemaTypeName(id)`

```typescript
schemaTypeName(id: string): string
```

The name Localess gives a schema's types and components: `-`, `_`, `.` and spaces separate words, and each word starts upper case, as the
name does. The case inside a word is kept.

| `id`                                                             | Returns                       |
| ---------------------------------------------------------------- | ----------------------------- |
| `'hero-banner'`, `'hero_banner'`, `'heroBanner'`, `'HeroBanner'` | `'HeroBanner'`                |
| `'page'`                                                         | `'Page'`                      |
| `'HTMLBlock'` / `'html-block'`                                   | `'HTMLBlock'` / `'HtmlBlock'` |

Localess refuses two schema ids with one name, so the name identifies a schema in its space. The CLI names generated types with it, and the
framework packages that register components from a folder match a file to a schema through it: `hero-banner.tsx` and `HeroBanner.tsx` both
serve the schema `hero-banner`, as they serve `HeroBanner`.
