---
name: localess-model
description: Shared domain-model types for the Localess headless CMS — Content, ContentAsset, ContentLink, ContentReference, ContentRichText, Locale, Space, Translations, related asset/link/reference shapes, and the schema wire model (SchemaExport, SchemaField, SchemaFieldKind). Zero dependencies. Use when you need the canonical shape of a Localess API value.
---

# @localess/model

Pure TypeScript type aliases for Localess domain values — no
runtime code, no dependencies. Re-exported through `@localess/client`,
`@localess/richtext`, `@localess/schema`, every framework package, and
`@localess/cli` — most consumers get these types through one of those
packages rather than installing this one directly.

See `docs/model.md` in the repo (or the type table below) for the full list.

## Types

| Type | Shape |
|---|---|
| `Locale` | `{ id: string; name: string }` |
| `Space` | `{ id, name, locales: Locale[], defaultLocale: Locale, createdAt, updatedAt }` |
| `Content<T>` | `ContentMetadata & { kind: 'document'; locale: string; data?: T; links?: Links; references?: References; assets?: Assets }` |
| `ContentData` | `ContentDataSchema`, nothing more: fields come from your generated type (`getContentBySlug<Page>()`); a generated type, or an interface of your own, satisfies `T extends ContentData` |
| `ContentDataSchema` | `{ _id: string; _schema: string }` — the pair every `ContentData` carries |
| `ContentDataField` | `string \| string[] \| number \| boolean \| ContentLink \| ContentRichText \| ContentData \| ContentData[] \| ContentAsset \| ContentAsset[] \| ContentReference \| ContentReference[]` |
| `ContentMetadata` | `{ id, name, slug, fullSlug, parentSlug, kind: 'folder' \| 'document', createdAt, updatedAt, publishedAt? }` |
| `ContentAsset` | `{ kind: 'asset'; uri: string }` |
| `ContentLink` | `{ kind: 'link'; target: '_blank' \| '_self'; type: 'url' \| 'content'; uri: string }` |
| `ContentReference` | `{ kind: 'reference'; uri: string }` |
| `ContentRichText` | `{ type: string; content?: ContentRichText[]; text?: string; marks?: ContentRichTextMark[]; attrs?: Record<string, string | number | boolean | null | undefined>; kind?: never }` |
| `ContentRichTextMark` | `{ type: string; attrs?: Record<string, string | number | boolean | null | undefined> }` |
| `Links` | `Record<string, ContentMetadata>` |
| `References` | `Record<string, Content>` — field coverage depends on the producing endpoint |
| `Assets` | `Record<string, AssetMetadata>` |
| `AssetMetadata` | `{ id, name, extension, type, size, alt?, width?, height?, duration? }` — `size` in bytes; `width`/`height` in pixels with EXIF orientation applied; `duration` in whole seconds for video and animated images |
| `AssetTransformParams` | `{ w?, h?, q?, f?: 'webp' \| 'jpeg' \| 'png' \| 'avif', fit?: 'cover' \| 'contain' \| 'inside' \| 'outside' \| 'fill', thumbnail? }` — `fit` applies only when **both** `w` and `h` are set. The `download` parameter was removed in v4; use the client's `assetDownloadLink` |
| `Translations` | `Record<string, string>` |

### Schema wire model (moved from `@localess/schema` — ADR 009)

| Type | Shape |
|---|---|
| `SchemaType` | `'root' \| 'node' \| 'enum'` |
| `SchemaFieldKind` | `'text' \| 'textarea' \| 'richtext' \| 'markdown' \| 'number' \| 'color' \| 'date' \| 'datetime' \| 'boolean' \| 'option' \| 'options' \| 'link' \| 'reference' \| 'references' \| 'asset' \| 'assets' \| 'schema' \| 'schemas'` |
| `AssetFileType` | `'any' \| 'image' \| 'video' \| 'text' \| 'audio' \| 'application'` |
| `SchemaEnumValue` | `{ name: string; value: string }` |
| `SchemaFieldBase` | `{ name, kind, displayName?, required?, description? }` |
| `SchemaFieldTranslatable` | `{ translatable?: boolean }` — mixed into every kind except `reference`/`references`/`schema`/`schemas`, which the Studio editor never translates. On a `SchemaField` union, narrow by `kind` (or check `'translatable' in field`) before reading it |
| `TranslatableSchemaFieldKind` | `SchemaFieldKind` minus `'reference' \| 'references' \| 'schema' \| 'schemas'` |
| `SchemaField` | Union of `SchemaFieldText \| SchemaFieldTextarea \| SchemaFieldRichText \| SchemaFieldMarkdown \| SchemaFieldNumber \| SchemaFieldColor \| SchemaFieldDate \| SchemaFieldDateTime \| SchemaFieldBoolean \| SchemaFieldSchema \| SchemaFieldSchemas \| SchemaFieldOption \| SchemaFieldOptions \| SchemaFieldLink \| SchemaFieldReference \| SchemaFieldReferences \| SchemaFieldAsset \| SchemaFieldAssets` (each extends `SchemaFieldBase`) |
| `SchemaFieldText`, `SchemaFieldTextarea`, `SchemaFieldRichText`, `SchemaFieldMarkdown` | `SchemaFieldBase & SchemaFieldTranslatable & { kind: 'text' \| 'textarea' \| 'richtext' \| 'markdown'; minLength?: number; maxLength?: number }` |
| `SchemaFieldNumber` | `SchemaFieldBase & SchemaFieldTranslatable & { kind: 'number'; minValue?: number; maxValue?: number }` |
| `SchemaFieldColor`, `SchemaFieldDate`, `SchemaFieldDateTime`, `SchemaFieldBoolean`, `SchemaFieldLink` | `SchemaFieldBase & SchemaFieldTranslatable & { kind: 'color' \| 'date' \| 'datetime' \| 'boolean' \| 'link' }` — no extras |
| `SchemaFieldOption` | `SchemaFieldBase & SchemaFieldTranslatable & { kind: 'option'; source: string }` (`source` = `enum` schema id) |
| `SchemaFieldOptions` | `SchemaFieldBase & SchemaFieldTranslatable & { kind: 'options'; source: string; minValues?: number; maxValues?: number }` |
| `SchemaFieldReference`, `SchemaFieldReferences` | `SchemaFieldBase & { kind: 'reference' \| 'references'; path?: string }` |
| `SchemaFieldAsset`, `SchemaFieldAssets` | `SchemaFieldBase & SchemaFieldTranslatable & { kind: 'asset' \| 'assets'; fileType?: AssetFileType }` (the one file type the picker offers) |
| `SchemaFieldSchema`, `SchemaFieldSchemas` | `SchemaFieldBase & { kind: 'schema' \| 'schemas'; schemas?: string[] }` (allowed `node` schema ids; when absent or empty the editor can add no block) |
| `SchemaComponentExport` | `{ id, type: 'root' \| 'node', displayName?, description?, labels?, previewField?, fields?: SchemaField[] }` |
| `SchemaEnumExport` | `{ id, type: 'enum', displayName?, description?, labels?, values?: SchemaEnumValue[] }` |
| `SchemaExport` | `SchemaComponentExport \| SchemaEnumExport` |

All of these are re-exported unchanged by `@localess/schema` (its
`src/index.ts` has `export type * from '@localess/model'`); `@localess/schema`
adds the authoring/inference layer on top (`defineSchema`, `defineField`,
`InferContentData`, `validate`, …).
