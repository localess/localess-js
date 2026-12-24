# Platform fixes the SDK would like

**Status:** All done in the platform (`localess`) on 2026-12-22 · **Spans:** platform; the SDK side is done unless an item says otherwise ·
**Recorded:** 2026-12-20, from the reviews of `@localess/cli`, `@localess/client`, `@localess/model` and `type generate`. Line numbers are
at platform commit `6fd84ab`.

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

## 7. Spec examples that show old shapes — done

Done on 2026-12-22: the examples have `_schema`, UUIDs for every space, document and asset, and every required key. The ids of a content and
an asset are declared `format: 'uuid'`; a link's, asset's or reference's `uri` has no format, since a link's may be a URL or a path.
