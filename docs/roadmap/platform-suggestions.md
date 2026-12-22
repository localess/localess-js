# Platform fixes the SDK would like

**Status:** Suggestions for the platform (`localess`), items 1 to 6 done · **Spans:** platform; the SDK side is done unless an item says
otherwise · **Recorded:** 2026-12-20, from the reviews of `@localess/cli`, `@localess/client`, `@localess/model` and `type generate`. Line
numbers are at platform commit `6fd84ab`.

Each item is a place where the platform and what the SDK now assumes disagree. The first three change what a spec consumer gets; the rest
are smaller.

## 1. Reserve the fixed components the spec already has — done

Done on 2026-12-22, by a prefix instead of a list: every fixed component starts with `Localess` (`LocalessContent`), and no schema's type
name may ([type-name-namespacing.md](type-name-namespacing.md)). A stored schema that has such a name keeps it, and gets a component with a
number (`LocalessAssets2`).

## 2. Map `_schema` values to components in the `LocalessContentData` discriminator — done

Done on 2026-12-22: `LocalessContentData` and every `schema` and `schemas` field have the `mapping` from the schema's id (`docArticle`), the
value of `_schema`, to its component (`DocArticle`).

## 3. Name schema components with `schemaTypeName` — done

Done on 2026-12-22: a component has the name `type generate` gives the schema's type (`hero-banner` is `HeroBanner`, no longer
`Hero-banner`), and a clash gets a number by the same rule.

## 4. Describe rich text fully, and add `ContentRichTextMark` — done

Done on 2026-12-22: `LocalessContentRichText` has `text`, `marks` and `attrs`, with the attributes of each node listed, and
`LocalessContentRichTextMark` is a component.

## 5. `Content` is always a document — done

Done on 2026-12-22: `LocalessContent` has `kind: 'document'`; `LocalessContentMetadata` keeps both kinds, since the links list folders too.

## 6. Send zod's `issues`, not the serialized `ZodError` — done

Done on 2026-12-22: a refused body answers `details: { issues: [{ path, message }] }`, and the CLI no longer parses the serialized
`ZodError`. A field is checked by its `kind` and a schema by its `type`, so an issue names the value that is wrong instead of
`Invalid input` for the whole schema.

## 7. Spec examples that show old shapes

**Where:** `open-api.ts:258`, and the asset ids at `open-api.ts:33`, `101`, `106`.

- The `Content` example's `data` has `schema: 'docArticle'`; content carries `_schema`.
- Asset ids are UUIDs (a legacy Firebase id only redirects to the UUID URL), but the `AssetMetadata` and `ContentAsset` examples use the
  Firebase-style `WLWc4vOACzG1QjK9AEo9`. `ContentAsset.uri` is also declared `format: 'uri'`, though it holds the asset's id, not a URI.

**Suggestion:** `_schema: 'docArticle'`; a UUID in the asset examples (the SDK docs use `0193a5b2-7c1e-7d4a-9f3e-2b8c6d1e4f5a`);
`format: 'uuid'` on `ContentAsset.uri`.
