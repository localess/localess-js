# Exports

Everything comes from the one entry point, `@localess/schema`.

```typescript
// Defining (docs/defining.md)
export { defineSchema }; // (definition) => the root/node schema, references turned into ids; throws on a duplicate field name
export { defineEnum }; // (definition) => the enum schema, with type: 'enum' added
export { defineField }; // (field) => the field unchanged, checked against its kind
export { defineConfig }; // ({ schemas }) => the config unchanged; throws on a duplicate schema id

// Checking and exporting (docs/validation.md)
export { validate }; // (config) => ValidationResult; checks schemas, not content; never throws for a config
export { toSchemaExport }; // (config) => SchemaExport[], the Management API format

// Inference (docs/inference.md)
export type { InferContent }; // <S, C>: content type of schema S, resolved against config C
export type { InferContentData }; // <C>: union of every root schema's content type
export type { InferEnum }; // <E>: an enum's values as a literal union

// Authoring types
export type { ComponentDefinition }; // what defineSchema returns, read-only
export type { EnumDefinition }; // what defineEnum returns, read-only
export type { SchemaDefinition }; // ComponentDefinition | EnumDefinition
export type { LocalessSchemaConfig }; // { schemas: readonly SchemaDefinition[] }: what validate and toSchemaExport take
export type { SchemaFieldInput }; // a field as written: source and schemas also take definitions
export type { ComponentDefinitionInput }; // a root/node schema as written
export type { EnumDefinitionInput }; // an enum as written

// Validation results
export type { ValidationIssue }; // { severity: 'error' | 'warning'; code; path; message }
export type { ValidationResult }; // { ok: boolean; issues: ValidationIssue[] }

// Schema wire model, from @localess/model (re-exported unchanged, like every other model type)
export type { SchemaExport }; // SchemaComponentExport | SchemaEnumExport
export type { SchemaComponentExport }; // a root or node schema as Localess stores it
export type { SchemaEnumExport }; // an enum schema as Localess stores it
export type { SchemaEnumValue }; // { name, value, deprecated?, deprecatedDescription? }
export type { SchemaType }; // 'root' | 'node' | 'enum'
export type { SchemaDeprecatable }; // { deprecated?, deprecatedDescription? }: schemas, fields and enum values have it
export type { SchemaField }; // the union of every field kind below
export type { SchemaFieldKind }; // 'text' | 'textarea' | ... | 'schemas'
export type { SchemaFieldBase }; // name, kind, displayName, required, description, deprecated, deprecatedDescription
export type { AssetFileType }; // 'any' | 'image' | 'video' | 'text' | 'audio' | 'application'
export type { SchemaFieldText, SchemaFieldTextarea, SchemaFieldMarkdown, SchemaFieldRichText };
export type { SchemaFieldNumber, SchemaFieldColor, SchemaFieldDate, SchemaFieldDateTime, SchemaFieldBoolean };
export type { SchemaFieldOption, SchemaFieldOptions, SchemaFieldLink };
export type { SchemaFieldReference, SchemaFieldReferences, SchemaFieldAsset, SchemaFieldAssets };
export type { SchemaFieldSchema, SchemaFieldSchemas };

// Content values the inferred types use, from @localess/model
export type { ContentAsset, ContentLink, ContentReference, ContentRichText };
```

Every other `@localess/model` type (`Content`, `Links`, `Locale`, …) is exported here too, unchanged, the same types your framework package
exports.

## What a definition holds

Definitions are plain objects, so code can read them at run time.

- `defineEnum` returns `{ id, type: 'enum', displayName?, description?, labels?, deprecated?, deprecatedDescription?, values }`, with
  `values` kept as written, literal types included.
- `defineSchema` returns `{ id, type, displayName?, description?, labels?, deprecated?, deprecatedDescription?, previewField?, fields? }`.
  Its `fields` hold references as ids (`source: 'ButtonType'`, `schemas: ['Button']`), the form Localess stores.

```typescript
import { defineEnum, type InferEnum } from '@localess/schema';

export const ButtonType = defineEnum({
  id: 'ButtonType',
  values: [
    { name: 'Primary', value: 'primary' },
    { name: 'Secondary', value: 'secondary' },
  ],
});

// The editor's labels for a select: { label: 'Primary' | 'Secondary'; value: 'primary' | 'secondary' }[]
const options = ButtonType.values.map(it => ({ label: it.name, value: it.value }));
const kind: InferEnum<typeof ButtonType> = options[0].value;
```

Reading a definition at run time imports its schema file as a value, so the app bundle includes that file and the `@localess/schema`
functions it calls (`sideEffects: false`, the rest is left out). List `@localess/schema` under `dependencies` then, not `devDependencies`.
Code that needs only types keeps `import type` ([inference.md](inference.md)).

`toSchemaExport(config)` gives a whole config in the Management API format ([validation.md](validation.md)).
