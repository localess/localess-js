<br/>
<br/>
<img src="https://raw.githubusercontent.com/localess/localess/main/docs/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# @localess/model

The shared domain-model types for the [Localess](https://localess.app) headless CMS — `Content`, `ContentAsset`, `ContentLink`,
`ContentReference`, `Locale`, `Space`, `Translations` and the rest of the shapes the Localess API returns — three helpers that read them,
`findLink`, `findReference` and `findAsset`, and `schemaTypeName`, the name Localess gives a schema's types and components.

Every other `@localess/*` package builds on these types and re-exports the ones it touches, so you rarely install this package directly.
Reach for it when you want the types **without** a runtime dependency: a shared `types` workspace, a server DTO, a fixture file, or a
package of your own that describes Localess content without talking to the API.

**Zero dependencies of any kind.** `package.json` has no `dependencies` key at all. The only runtime values are the three helpers and
`schemaTypeName`, pure functions with no I/O; a bundler drops the ones you do not import, so importing types costs nothing at runtime. See
[ADR 009](https://github.com/localess/localess-js/blob/main/docs/decisions/009-shared-model-package.md).

## Requirements

- Node.js >= 24.0.0

Upgrading from 4.x? Follow the [upgrade guide](https://github.com/localess/localess-js/blob/main/UPGRADING.md).

## Installation

```bash
# npm
npm install @localess/model

# yarn
yarn add @localess/model

# pnpm
pnpm add @localess/model
```

---

## The shape of a content response

`Content<T>` is the envelope returned by `getContentBySlug` / `getContentById`; `T` is the shape of its `data`. This is a real response
body, trimmed from the [schema playground](https://github.com/localess/localess-js/tree/main/playgrounds/schema):

```ts
import type { Content } from '@localess/model';

const response: Content<PageContent> = {
  id: '0199a3f2-7c1e-7b52-9d4e-3f6a8b2c5d10',
  name: 'Home',
  locale: 'en',
  kind: 'document',
  slug: 'home',
  fullSlug: 'home',
  parentSlug: '',
  createdAt: '2025-04-17T07:58:46.492Z',
  updatedAt: '2026-08-31T15:39:32.553Z',
  publishedAt: '2026-08-31T15:39:39.469Z',
  data: {
    _id: '9cf406ab-939b-4855-a700-eba3dd77ccd6',
    _schema: 'Page',
    title: 'Hello World',
    buttons: [
      { _id: 'e188a55d-8f78-47af-b412-40f2460bd33c', _schema: 'Button', label: 'Primary', type: 'primary' },
      { _id: 'a1635a22-e214-49e4-8349-cf41d239c770', _schema: 'Button', label: 'Secondary', type: 'secondary' },
    ],
  },
};
```

Every content block carries `_id` and `_schema` — that pair is what the Visual Editor uses to map a rendered element back to the block a
user clicked, and what `localessEditable()` reads.

To get `PageContent` inferred from your schema definitions instead of writing it by hand, see [`@localess/schema`](../schema).

---

## Core types

| Type                  | Shape                                                                                                                                                                                  |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Content<T>`          | The response envelope: `id`, `name`, `slug`, `fullSlug`, `parentSlug`, `kind` (always `'document'`), `locale`, timestamps, `data?: T`, and optional `links`/`references`/`assets` maps |
| `ContentData`         | A content block's base — `_id` and `_schema`; its fields come from your generated type (`Content<Page>`)                                                                               |
| `ContentDataSchema`   | Just the `_id` / `_schema` pair every block carries                                                                                                                                    |
| `ContentAsset`        | `{ kind: 'asset'; uri: string }` — a reference to an uploaded file                                                                                                                     |
| `ContentLink`         | `{ kind: 'link'; target: '_blank' \| '_self'; type: 'url' \| 'content'; uri: string }`                                                                                                 |
| `ContentReference`    | `{ kind: 'reference'; uri: string }`                                                                                                                                                   |
| `ContentRichText`     | A rich text node as stored (TipTap JSON): `type`, `content`, `text`, `marks`, `attrs` — for the exact node/mark union use [`@localess/richtext`](../richtext)                          |
| `ContentRichTextMark` | A mark on a `text` node (`bold`, `link`, …)                                                                                                                                            |
| `Links`               | `Record<string, ContentMetadata>` — resolved link targets                                                                                                                              |
| `References`          | `Record<string, Content>` — resolved references                                                                                                                                        |
| `Assets`              | `Record<string, AssetMetadata>` — resolved asset metadata                                                                                                                              |
| `Locale`              | A space locale: `id`, `name`                                                                                                                                                           |
| `Space`               | Space metadata                                                                                                                                                                         |
| `Translations`        | `Record<string, string>`                                                                                                                                                               |

A lookup in `Links`, `References` or `Assets` can miss: the target was deleted, is not published, or was not resolved. The types still say
every lookup succeeds, so `references[uri].data` compiles and then throws on a missing key. Use the helpers below, check the result
(`references?.[uri]?.data`), or turn on `noUncheckedIndexedAccess` in your `tsconfig.json`: a lookup then types as `Content | undefined`,
while `Object.values`/`Object.entries` stay non-optional. The option applies to every index lookup in your project, arrays included.

## Content helpers

A `link`, `reference` or `asset` field holds only a `uri`. Fetch with `resolveLink`, `resolveReference` or `resolveAsset` and the response
carries the `links`, `references` and `assets` maps the helpers read:

```ts
import { findAsset, findLink, findReference } from '@localess/model';

const href = findLink(content.links, data.cta); // '/about', a URL, '/not-found' or '#'
const author = findReference<Author>(content.references, data.author); // Content<Author> | undefined
const image = findAsset(content.assets, data.image); // AssetMetadata | undefined
```

| Helper                                    | Returns                                                                                                                                                                                                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `findLink(links, link)`                   | For a `content` link, `'/'` and the linked document's `fullSlug`, or `'/not-found'` when `links` does not hold it. For a `url` link, the URL, or `'#'` when it would run script (`javascript:`, `data:`, `vbscript:`). `'#'` for an empty field, including one with `uri: null` |
| `findReference<T>(references, reference)` | The referenced document, typed `Content<T>`, or `undefined`                                                                                                                                                                                                                     |
| `findAsset(assets, asset)`                | The asset's `AssetMetadata`, or `undefined`                                                                                                                                                                                                                                     |

`findReference` and `findAsset` take `undefined` for an empty optional field, and return `undefined` for a missing map or a target the map
does not hold: no index lookup that throws. Every framework package re-exports all three, and `@localess/client` too.

The schema wire model (`SchemaExport`, `SchemaField`, `SchemaFieldKind`, …) also lives here, so `@localess/schema` and `@localess/cli` agree
on the format without depending on each other.

---

## Assets

`ContentAsset` is only a URI. When you fetch with `resolveAsset: true`, the API additionally returns an `Assets` map of `AssetMetadata`:

```ts
import type { AssetMetadata } from '@localess/model';

// `width`/`height` let you reserve the layout box before the image loads,
// instead of paying a request to find out how big it is.
function describe(meta: AssetMetadata): string {
  const megabytes = (meta.size / 1024 / 1024).toFixed(1);
  return `${meta.name}${meta.extension} — ${meta.width}×${meta.height}, ${megabytes} MB`;
}
```

| Field                | Type     | Notes                                                                                                        |
| -------------------- | -------- | ------------------------------------------------------------------------------------------------------------ |
| `id`                 | `string` | Unique identifier                                                                                            |
| `name`               | `string` | File name, without extension                                                                                 |
| `extension`          | `string` | Including the dot, e.g. `.jpg`                                                                               |
| `type`               | `string` | MIME type                                                                                                    |
| `size`               | `number` | **Required.** File size in bytes — the one field you cannot derive from any other                            |
| `alt?`               | `string` | Alternative text                                                                                             |
| `width?` / `height?` | `number` | Rendered pixels, EXIF orientation already applied. Use them to reserve the layout box before the image loads |
| `duration?`          | `number` | Playback length in whole seconds, for video and animated images                                              |

`AssetTransformParams` describes the image transforms `assetLink()` accepts — `w`, `h`, `q`, `f`, `fit`, `thumbnail`. `fit` applies only
when **both** `w` and `h` are set.

> **Changed in v4.** The `download` parameter was removed. Use the client's `assetDownloadLink(asset)` instead.

---

## Documentation

| File                                                | Covers                                                                                                                                      |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| [content.md](./docs/content.md)                     | `Content<T>`, `ContentData` and typing it, the field values, the `links`, `references` and `assets` maps, `Space`, `Locale`, `Translations` |
| [helpers.md](./docs/helpers.md)                     | `findLink`, `findReference`, `findAsset`                                                                                                    |
| [assets.md](./docs/assets.md)                       | `AssetMetadata` and `AssetTransformParams`                                                                                                  |
| [schema-wire-model.md](./docs/schema-wire-model.md) | `SchemaExport`, `SchemaField` and the other schema definition types                                                                         |
| [api-reference.md](./docs/api-reference.md)         | Every export                                                                                                                                |

## AI coding agents

This package ships its documentation for AI coding agents: [`AGENTS.md`](./AGENTS.md) (rules and an index) and [`docs/`](./docs) (one file
per topic). They describe the version you installed. Agents do not search `node_modules` on their own, so in your app's folder run:

```bash
npx @localess/cli agents-md
```

It copies the rules and the doc index of each installed `@localess/*` package into your project's `AGENTS.md`, and makes `CLAUDE.md` import
it for Claude Code. Run it again after upgrading, or check it in CI with `--check`. It replaces the `SKILL.md` of 4.x, which is no longer
shipped: remove an `@node_modules/@localess/model/SKILL.md` line from your agent instructions.

## Related

- [`@localess/client`](../client) — fetches the content these types describe
- [`@localess/schema`](../schema) — infers `ContentData` shapes from your schema definitions
- [`@localess/richtext`](../richtext) — the precise rich text node model

## License

[MIT](./LICENSE) © [Lessify](https://github.com/Lessify)
