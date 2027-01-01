# The schema wire model

The shape of a schema definition as the Localess API stores it: what `localess schema pull` writes, `localess schema push` sends, and
`@localess/schema`'s `toSchemaExport()` produces. To write schemas in code, with content types inferred from them, use `@localess/schema`,
which re-exports all of these; use them directly only to read or write the JSON.

Every string literal matches the API's own values: definitions round-trip through pull and push with no mapping layer.

## Schemas

```typescript
type SchemaExport = SchemaComponentExport | SchemaEnumExport;
```

| Type                    | Shape                                                                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `SchemaType`            | `'root' \| 'node' \| 'enum'`: a content type, a block nested in one, a fixed set of values                                        |
| `SchemaComponentExport` | `{ id, type: 'root' \| 'node', displayName?, description?, labels?: string[], previewField?, fields?: SchemaField[] }`            |
| `SchemaEnumExport`      | `{ id, type: 'enum', displayName?, description?, labels?: string[], values?: SchemaEnumValue[] }`                                 |
| `SchemaEnumValue`       | `{ name: string; value: string }`                                                                                                 |
| `SchemaDeprecatable`    | `{ deprecated?: boolean; deprecatedDescription?: string }`, part of the three above and of every field (Localess 5.4.0 and later) |

`id` is the schema's id: the `_schema` of the content it types.

## Fields

```text
type SchemaField = SchemaFieldText | SchemaFieldTextarea | … | SchemaFieldAssets; // one per kind
```

Every field has `SchemaFieldBase`:
`{ name, kind: SchemaFieldKind, displayName?, required?, description?, deprecated?, deprecatedDescription? }`. Narrow a `SchemaField` by
`kind` to read the rest. Localess stores a switch only when it is `true`, and never `required` on a `deprecated` field.

| `kind`                                     | Type                                                                                   | Adds                                                                                                                                           |
| ------------------------------------------ | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `text`, `textarea`, `richtext`, `markdown` | `SchemaFieldText`, `SchemaFieldTextarea`, `SchemaFieldRichText`, `SchemaFieldMarkdown` | `minLength?`, `maxLength?`                                                                                                                     |
| `number`                                   | `SchemaFieldNumber`                                                                    | `minValue?`, `maxValue?`                                                                                                                       |
| `date`, `datetime`                         | `SchemaFieldDate`, `SchemaFieldDateTime`                                               | `minDate?`, `maxDate?`: strings in the field's own format                                                                                      |
| `color`, `boolean`, `link`                 | `SchemaFieldColor`, `SchemaFieldBoolean`, `SchemaFieldLink`                            | nothing                                                                                                                                        |
| `option`                                   | `SchemaFieldOption`                                                                    | `source`: the id of an `enum` schema                                                                                                           |
| `options`                                  | `SchemaFieldOptions`                                                                   | `source`, `minValues?`, `maxValues?`                                                                                                           |
| `reference`, `references`                  | `SchemaFieldReference`, `SchemaFieldReferences`                                        | `path?`; `references` also `minValues?`, `maxValues?`                                                                                          |
| `asset`, `assets`                          | `SchemaFieldAsset`, `SchemaFieldAssets`                                                | `fileType?: AssetFileType`, the one file type the picker offers; `assets` also `minValues?`, `maxValues?`                                      |
| `schema`, `schemas`                        | `SchemaFieldSchema`, `SchemaFieldSchemas`                                              | `schemas?: string[]`, the ids of the `node` schemas allowed; with none, the editor can add no block; `schemas` also `minValues?`, `maxValues?` |

| Type                          | Is                                                                                                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SchemaFieldKind`             | the union of the 18 kinds above                                                                                                                                                                                                        |
| `AssetFileType`               | `'any' \| 'image' \| 'video' \| 'text' \| 'audio' \| 'application'`                                                                                                                                                                    |
| `SchemaFieldTranslatable`     | `{ translatable?: boolean }`, part of every kind but `reference`, `references`, `schema` and `schemas`, which the editor never translates. On a `SchemaField`, narrow by `kind` (or check `'translatable' in field`) before reading it |
| `SchemaFieldLengthLimits`     | `{ minLength?, maxLength? }`, part of `text`, `textarea`, `richtext` and `markdown`                                                                                                                                                    |
| `SchemaFieldNumberLimits`     | `{ minValue?, maxValue? }`, part of `number`                                                                                                                                                                                           |
| `SchemaFieldDateLimits`       | `{ minDate?, maxDate? }`, part of `date` and `datetime`                                                                                                                                                                                |
| `SchemaFieldEntryLimits`      | `{ minValues?, maxValues? }`, part of the kinds that hold a list: `options`, `references`, `assets` and `schemas`                                                                                                                      |
| `TranslatableSchemaFieldKind` | the kinds that take `translatable`                                                                                                                                                                                                     |
| `SchemaFieldBase`             | the fields every kind has                                                                                                                                                                                                              |
