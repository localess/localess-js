# Exports

One entry point: `@localess/model`. Everything is a type, except the three helpers and `schemaTypeName`.

```typescript
// Content (docs/content.md)
export type { Content }; // <T extends ContentData = ContentData> the response of a content fetch
export type { ContentMetadata }; // id, name, slug, fullSlug, parentSlug, kind, createdAt, updatedAt, publishedAt?
export type { ContentData }; // = ContentDataSchema; the fields come from your schema's type
export type { ContentDataSchema }; // { _id: string; _schema: string }
export type { ContentDataField }; // the union of the values a field can hold
export type { ContentLink }; // { kind: 'link'; type: 'url' | 'content'; target: '_blank' | '_self'; uri }
export type { ContentReference }; // { kind: 'reference'; uri }
export type { ContentAsset }; // { kind: 'asset'; uri }
export type { ContentRichText }; // { type; content?; text?; marks?; attrs?; kind?: never }
export type { ContentRichTextMark }; // { type; attrs? }
export type { Links }; // Record<string, ContentMetadata>
export type { References }; // Record<string, Content>
export type { Assets }; // Record<string, AssetMetadata>
export type { Space }; // { id, name, locales, defaultLocale, createdAt, updatedAt }
export type { Locale }; // { id, name }
export type { Translations }; // Record<string, string>

// Helpers (docs/helpers.md)
export { findLink }; // (links: Links | undefined, link: ContentLink | undefined) => string
export { findReference }; // <T>(references: References | undefined, reference: ContentReference | undefined) => Content<T> | undefined
export { findAsset }; // (assets: Assets | undefined, asset: ContentAsset | undefined) => AssetMetadata | undefined
export { schemaTypeName }; // (id: string) => string: 'hero-banner' -> 'HeroBanner'

// Assets (docs/assets.md)
export type { AssetMetadata }; // id, name, extension, type, size, alt?, width?, height?, duration?
export type { AssetTransformParams }; // w?, h?, q?, f?, fit?, thumbnail?

// The schema wire model (docs/schema-wire-model.md)
export type { SchemaExport, SchemaComponentExport, SchemaEnumExport, SchemaEnumValue, SchemaType };
export type { SchemaField, SchemaFieldBase, SchemaFieldKind, SchemaFieldTranslatable, TranslatableSchemaFieldKind };
export type { SchemaFieldLengthLimits, SchemaFieldNumberLimits, SchemaFieldDateLimits, SchemaFieldEntryLimits };
export type { AssetFileType };
export type {
  SchemaFieldText,
  SchemaFieldTextarea,
  SchemaFieldRichText,
  SchemaFieldMarkdown,
  SchemaFieldNumber,
  SchemaFieldColor,
  SchemaFieldDate,
  SchemaFieldDateTime,
  SchemaFieldBoolean,
  SchemaFieldLink,
  SchemaFieldOption,
  SchemaFieldOptions,
  SchemaFieldReference,
  SchemaFieldReferences,
  SchemaFieldAsset,
  SchemaFieldAssets,
  SchemaFieldSchema,
  SchemaFieldSchemas,
};
```

## Where else these names are exported

`@localess/client`, `@localess/schema` and every framework package re-export all of the types (`export type * from '@localess/model'`), and
the client and the framework packages re-export the three helpers. `@localess/live-preview` and `@localess/richtext` use some of the types
without re-exporting them all: `@localess/richtext` re-exports `ContentRichText`.
