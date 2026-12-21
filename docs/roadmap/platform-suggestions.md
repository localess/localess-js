# Platform fixes the SDK would like

**Status:** Suggestions for the platform (`localess`), not started · **Spans:** platform; the SDK side is done unless an item says otherwise
**Recorded:** 2026-12-20, from the reviews of `@localess/cli`, `@localess/client`, `@localess/model` and `type generate`. Line numbers are
at platform commit `6fd84ab`.

Each item is a place where the platform and what the SDK now assumes disagree. The first three change what a spec consumer gets; the rest
are smaller. [type-name-namespacing.md](type-name-namespacing.md) is the long-term fix for items 1 and 3; the changes here make sense before
it.

## 1. Reserve the fixed components the spec already has

**Where:** `RESERVED_SCHEMA_NAMES` in `packages/shared/src/models/schema.model.ts:20` (9 names);
`apps/server/src/modules/schemas/utils/open-api.ts:459`.

`generateOpenApi` puts 12 fixed components in `components.schemas` (`Translations`, `AssetMetadata`, `ContentAsset`, `ContentLink`,
`ContentReference`, `ContentRichText`, `Content`, `ContentMetadata`, `Links`, `Assets`, `References`, `ContentData`), then adds one
component per schema to the same map. The reserved list covers 9 of them, so a schema named `assets`, `references` or `asset-metadata`
passes validation and **replaces** the fixed component: every `$ref: '#/components/schemas/Assets'` in `Content` then points at the user's
schema.

**Suggestion:** add `AssetMetadata`, `Assets` and `References` to `RESERVED_SCHEMA_NAMES`, and `ContentRichTextMark` once item 4 adds that
component. `@localess/schema`'s `RESERVED_SCHEMA_NAMES` already refuses all 13, and `type generate` already renames a clashing type with a
`2` suffix (`Assets2`). Before the release, look for spaces that have a schema with one of these names: Localess refuses to rename a schema
that content uses, so they need a migration path, or the check applies only to new schemas.

## 2. Map `_schema` values to components in the `ContentData` discriminator

**Where:** `open-api.ts:445-455`.

`ContentData` is a `oneOf` of the root schemas with `discriminator: { propertyName: '_schema' }` and no `mapping`. Without a mapping,
OpenAPI 3.0 takes the property's value as the component name. But the value is the schema id (`docArticle`), and the component is the
capitalized id (`DocArticle`), so they never match and generators can't choose the type from `_schema`.

**Suggestion:** add `mapping: { docArticle: '#/components/schemas/DocArticle', … }`, one entry per root schema, built in the same loop that
builds `rootSchemas`.

## 3. Name schema components with `schemaTypeName`

**Where:** `open-api.ts` lines 441, 1129, 1257, 1268, 1341 and 1362, each `name[0].toUpperCase() + name.slice(1)`: the component names and
the `$ref`s to them.

The platform validates schema names, and reserved-name clashes, with `schemaTypeName` (`hero-banner`, `hero_banner` and `heroBanner` all
take `HeroBanner`), and the SDK uses the same rule (`type generate`, `schema pull`, component names). The spec doesn't: `hero-banner`
becomes the component `Hero-banner`. So a user who generates a client from the spec gets different type names from `type generate`, and the
reserved check (`content-data` → `ContentData`) protects a name the spec never produces (`Content-data`).

**Suggestion:** use `schemaTypeName` in all six places, ideally through one helper. This renames components for any schema whose name has
`-`, `_` or `.`, so it is breaking for anyone with a client generated from the spec; it fits a major release, possibly together with the
namespacing.

## 4. Describe rich text fully, and add `ContentRichTextMark`

**Where:** `ContentRichText` at `open-api.ts:165-194`.

The component has `type` and `content` only. The values Localess stores (TipTap JSON) also carry `text`, `marks` and `attrs`, and generated
clients drop or reject them. `@localess/model` has the full shape:

```ts
type ContentRichTextMark = { type: string; attrs?: Record<string, string | number | boolean | null | undefined> };
type ContentRichText = {
  type: string;
  content?: ContentRichText[];
  text?: string;
  marks?: ContentRichTextMark[];
  attrs?: Record<string, string | number | boolean | null | undefined>;
};
```

**Suggestion:** add `text`, `marks` (items `$ref: '#/components/schemas/ContentRichTextMark'`) and `attrs` to `ContentRichText`, add a
`ContentRichTextMark` component, and reserve that name (item 1).

## 5. `Content` is always a document

**Where:** `Content` at `open-api.ts:196-260` takes `kind` from `ContentMetadata` (`open-api.ts:273-277`, enum `['folder', 'document']`).

The content endpoints serve documents only (a folder's slug answers 404), so a `Content` never has `kind: 'folder'`. `@localess/model`'s
`Content` is `ContentMetadata & { kind: 'document'; … }`. `ContentMetadata` keeps both values, since `Links` lists folders too.

**Suggestion:** in `Content`'s own object, add `kind: { type: 'string', enum: ['document'] }` and list `kind` under `required`.

## 6. Send zod's `issues`, not the serialized `ZodError`

**Where:** `apps/server/src/modules/schemas/controllers/schema.management.controller.ts:56` and
`apps/server/src/modules/translations/controllers/translation.management.controller.ts:91`, both `{ details: body.error }`.

With zod 4.6.5, a `ZodError` turns into JSON as `{ name, message }`: the issues arrive as **one string**, the pretty-printed issue array
inside `message`, not as an array:

```json
{
  "details": { "name": "ZodError", "message": "[\n  {\n    \"expected\": \"string\", … \"path\": [\"schemas\", 0, \"id\"] … }\n]" },
  "message": "Bad request body",
  "status": "INVALID_ARGUMENT"
}
```

A client has to `JSON.parse` the message to show which field is wrong. The asset and task controllers already format `error.issues`
themselves.

**Suggestion:** send `{ details: { issues: body.error.issues } }` (or only `path` and `message` of each). The CLI already reads
`details.issues` and falls back to parsing the message (`zodIssues` in `packages/cli/src/client.ts`), so this breaks no CLI version.

## 7. Spec examples that show old shapes

**Where:** `open-api.ts:258`, and the asset ids at `open-api.ts:33`, `101`, `106`.

- The `Content` example's `data` has `schema: 'docArticle'`; content carries `_schema`.
- Asset ids are UUIDs (a legacy Firebase id only redirects to the UUID URL), but the `AssetMetadata` and `ContentAsset` examples use the
  Firebase-style `WLWc4vOACzG1QjK9AEo9`. `ContentAsset.uri` is also declared `format: 'uri'`, though it holds the asset's id, not a URI.

**Suggestion:** `_schema: 'docArticle'`; a UUID in the asset examples (the SDK docs use `0193a5b2-7c1e-7d4a-9f3e-2b8c6d1e4f5a`);
`format: 'uuid'` on `ContentAsset.uri`.
