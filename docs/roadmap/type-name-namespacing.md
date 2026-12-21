# Keep SDK type names apart from schema type names

**Status:** Backlog (not started) · **Spans:** SDK (this repo) + platform (`localess`, `open-api.ts`) **Recorded:** 2026-12-20, from the
review of `type generate` against `@localess/model`, `@localess/schema` and the platform's OpenAPI spec.

## Problem

A schema's type name (its id in PascalCase: `hero-banner` takes `HeroBanner`) shares a scope with names the SDK or the platform declares in
three places. Today a deny-list keeps them apart: `RESERVED_SCHEMA_NAMES` in `@localess/schema` (13 names), which `validate()` refuses and
`type generate` avoids by adding `2` (`Assets2`).

| Where                                | Shared scope                                                                                                                    | Clash today                                                                                                                                                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `localess.d.ts` from `type generate` | the 6 helper types (`ContentAsset`, …, `ContentData`) beside one type per schema                                                | prevented by the deny-list; the user's type is renamed with `2`                                                                                                                                                              |
| the platform's OpenAPI spec          | fixed components (`Content`, `Links`, `Assets`, `References`, `AssetMetadata`, …) beside one component per schema, in one map   | the platform reserves 9 names only, so a schema `assets` or `references` **overwrites** the fixed component; `open-api.ts` also names components `id[0].toUpperCase() + id.slice(1)` (`Hero-banner`), not `schemaTypeName()` |
| the user's code                      | `@localess/model` names re-exported by the framework packages (`Space`, `Locale`, `Translations`, …) beside the generated types | none in the file; only when one module imports both by name, which TypeScript reports at that import                                                                                                                         |

A deny-list doesn't scale: each new helper type or fixed component must be reserved, which breaks spaces that already use the name, and the
`2` suffix silently renames the user's type. Localess 5.0.0 still accepts `assets`, `references`, `asset-metadata` and
`content-rich-text-mark`, which the SDK already refuses.

## Proposal

1. **`type generate` declares its helper types in a namespace no schema can take** (SDK, breaking). A type name always starts upper case, so
   a lower-case namespace is safe:

   ```ts
   export declare namespace localess {
     type ContentAsset = { kind: 'asset'; uri: string };
     // ContentLink, ContentReference, ContentRichText, ContentRichTextMark
   }
   export type Assets = { _id: string; _schema: 'assets'; cover?: localess.ContentAsset };
   ```

   The file stays self-contained: importing `@localess/model` instead would fail under pnpm, where it is only a transitive dependency.
   Schema types are never renamed; the generator avoids `ContentData` only. Code importing `ContentAsset` from the generated file moves to
   the framework package or `localess.ContentAsset`.

2. **Document one import pattern** in the CLI and framework docs, rather than reserving every model name:

   ```ts
   import type * as Schema from './localess'; // Schema.Page, Schema.Space
   import type { Content, Space } from '@localess/react';
   ```

3. **The platform namespaces its fixed OpenAPI components** (platform, breaking for spec consumers): `Localess.ContentAsset`,
   `Localess.Content`, …, which no schema can produce, and names schema components with `schemaTypeName()`. Until then, it reserves the same
   13 names as the SDK.

After 1 and 3 the reserved list protects nothing but `ContentData`: freeze it at 13 meanwhile, and add no names.

## Open decisions

- **The generated `ContentData`** (the union of the root schemas, while `@localess/model`'s `ContentData` is the base `{ _id, _schema }`):
  keep it at the top level, rename it, or move it into the namespace (`localess.ContentData`).
- **`Assets`, `References`, `AssetMetadata`** in `RESERVED_SCHEMA_NAMES`: keep them until the platform namespaces its components, or drop
  them so spaces that use those names keep passing `schema push`.

## Related

- `packages/cli/src/commands/type/generate/generator.ts`, `packages/schema/src/validate.ts` (`RESERVED_SCHEMA_NAMES`)
- `packages/cli/src/commands/schema/field-kinds.test.ts`: the parity test between `type generate` and `InferContent`
- Platform: `apps/server/src/modules/schemas/utils/open-api.ts`, `packages/shared/src/models/schema.model.ts` (`RESERVED_SCHEMA_NAMES`,
  `schemaTypeName`)
