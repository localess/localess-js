# Validating and exporting

## `validate(config)`

**It checks schemas, not content.** This package has no check for a document you fetched, and passing one throws. The editor checks a
document when it is saved ([field-kinds.md](field-kinds.md)). To check one in your app, write a check of your own and type its result with
[`InferContent`](inference.md).

Checks a config against Localess's authoring rules, with no network. It does not throw: it returns `{ ok, issues }`, where each issue is
`{ severity: 'error' | 'warning', code, path, message }`. `ok` is `false` when any issue is an error; every rule reports an error except the
ones marked (warning) below. `path` is the schema id, or `<schemaId>.<fieldName>` / `<schemaId>.<enumValueName>`.

```ts
import { validate } from '@localess/schema';
import { config } from './schemas';

const result = validate(config);
for (const issue of result.issues) {
  console.error(`${issue.severity} ${issue.code} at ${issue.path}: ${issue.message}`);
}
```

`npx @localess/cli schema validate ./schemas/index.ts` runs the same check and exits `1` on an error, and `schema push` runs it before
sending. Neither type-checks the files: compile errors, such as a wrong-kind property in `defineField`, need `tsc --noEmit`, with the schema
files in the `include` of `tsconfig.json`.

| Code                                     | Rule                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schema/invalid-id`                      | A schema id matches `/^[a-zA-Z][a-zA-Z0-9_.-]*[a-zA-Z0-9]$/` and is 2-50 characters, as Localess requires                                                                                                                                                                                                                                      |
| `schema/reserved-id`                     | A schema id's type name (its PascalCase: `localess-hero` takes `LocalessHero`) does not start with `RESERVED_SCHEMA_PREFIX`, `Localess`. Localess gives that prefix to its own types: the OpenAPI spec's fixed components and the helper types `type generate` declares. Compared as written, so `locales-switcher` (`LocalesSwitcher`) passes |
| `schema/duplicate-id`                    | No two schemas of the config have one `id`; reported once per id (`page` and `Page` are two ids, which `schema/type-name-clash` refuses)                                                                                                                                                                                                       |
| `schema/type-name-clash`                 | No two schema ids take one type name (`hero-banner`, `heroBanner` and `HeroBanner` all take `HeroBanner`), or two that differ only in case (`herobanner`), whose component files macOS and Windows take for one; reported on each id after the first                                                                                           |
| `schema/display-name-too-long`           | A schema `displayName` is at most 50 characters                                                                                                                                                                                                                                                                                                |
| `schema/description-too-long`            | A schema `description` is at most 250 characters                                                                                                                                                                                                                                                                                               |
| `schema/invalid-label`                   | Each label is 2-50 characters with no spaces                                                                                                                                                                                                                                                                                                   |
| `schema/unknown-preview-field`           | `previewField` names a field of the same schema                                                                                                                                                                                                                                                                                                |
| `schema/preview-field-kind`              | ...of a kind that can be a preview: `text`, `textarea`, `number`, `color`, `date`, `datetime`, `boolean`, `option` or `options`                                                                                                                                                                                                                |
| `enum/invalid-value-name`                | An enum value's `name` is 1-50 characters, without spaces around                                                                                                                                                                                                                                                                               |
| `enum/invalid-value`                     | An enum `value` is 1-50 characters and matches `/^[a-zA-Z]$\|^[a-zA-Z][a-zA-Z0-9-_]*[a-zA-Z0-9]$/`                                                                                                                                                                                                                                             |
| `enum/duplicate-value`                   | No two values of an enum have one `value`: content stores the `value`, so it could not tell them apart                                                                                                                                                                                                                                         |
| `field/invalid-name`                     | A field name matches `/^[a-z][a-zA-Z0-9_]*[a-zA-Z0-9]$/`, is 2-30 characters, and does not contain `_i18n_`                                                                                                                                                                                                                                    |
| `field/duplicate-name`                   | No two fields of a schema have one `name` (case-sensitive: `heroTitle` and `herotitle` are two names); reported once per name                                                                                                                                                                                                                  |
| `field/reserved-name`                    | A field name is not (in any case) `_id` or `_schema`                                                                                                                                                                                                                                                                                           |
| `field/display-name-too-long`            | A field `displayName` is at most 30 characters                                                                                                                                                                                                                                                                                                 |
| `field/description-too-long`             | A field `description` is at most 250 characters                                                                                                                                                                                                                                                                                                |
| `field/deprecated-description-too-long`  | A field `deprecatedDescription` is at most 250 characters                                                                                                                                                                                                                                                                                      |
| `field/invalid-range`                    | `minLength` ≤ `maxLength`, `minValue` ≤ `maxValue` and `minValues` ≤ `maxValues` when both are set; `minLength`, `maxLength`, `minValues` and `maxValues` are whole numbers, not negative                                                                                                                                                      |
| `field/unresolved-source`                | An `option`/`options` `source` is the id of a schema in the config                                                                                                                                                                                                                                                                             |
| `field/source-not-enum`                  | ...and that schema is an `enum`                                                                                                                                                                                                                                                                                                                |
| `field/unresolved-schema-ref`            | Each `schema`/`schemas` entry is the id of a schema in the config                                                                                                                                                                                                                                                                              |
| `field/schema-ref-is-enum`               | ...and that schema is a `node`, not an `enum`                                                                                                                                                                                                                                                                                                  |
| `field/schema-ref-is-root`               | ...nor a `root`: the editor offers only `node` schemas                                                                                                                                                                                                                                                                                         |
| `field/translatable-unsupported`         | `translatable` is not set on `reference`, `references`, `schema` or `schemas`                                                                                                                                                                                                                                                                  |
| `field/missing-schemas`                  | A `schema`/`schemas` field lists at least one schema                                                                                                                                                                                                                                                                                           |
| `enum/duplicate-name` (warning)          | No two values of an enum have one `name`: editors could not tell them apart                                                                                                                                                                                                                                                                    |
| `field/not-deprecated` (warning)         | `deprecatedDescription` comes with `deprecated: true`: without it, nobody sees the message                                                                                                                                                                                                                                                     |
| `field/min-values-unreachable` (warning) | An `options` field's `minValues` is at most the number of values its enum has: more, and no selection can reach it                                                                                                                                                                                                                             |
| `enum/no-values` (warning)               | An `enum` has values: without any, its `option`/`options` fields offer nothing, and a `required` one can never be filled. A warning, since an enum is often created empty and filled in later                                                                                                                                                  |
| `schema/unused-node` (warning)           | A `node` is listed by a `schema`/`schemas` field of another schema in the config: the editor offers a `node` only there. A warning, since a schema that is only in Localess may list it                                                                                                                                                        |

Not checked here:

- a property the field's kind does not have: TypeScript reports it, in a bare literal as in `defineField`; if one reaches Localess anyway,
  it is dropped on push;
- rules that need the space, such as changing a schema's `type`: `schema diff` and `schema push` check those against Localess.

## `toSchemaExport(config)`

Maps a config to `SchemaExport[]`, the format the Localess Management API takes and returns for schemas, in the config's order. It drops
keys whose value is `undefined`, so the result survives `JSON.stringify` unchanged. It does no I/O; `@localess/cli` uses it to push. Call it
yourself to send schemas some other way, or to write them as JSON for review:

```ts
// scripts/export-schemas.ts
import { writeFileSync } from 'node:fs';
import { toSchemaExport } from '@localess/schema';
import { config } from '../schemas';

writeFileSync('schemas.json', JSON.stringify(toSchemaExport(config), null, 2));
```

Run it with tsx, a dev dependency of your own: `npm install -D tsx`, then `npx tsx scripts/export-schemas.ts`. Plain `node` runs it only
when every import names its file: `from '../schemas/index.ts'` here, and `from './hero-banner.ts'` between the schema files, which
`localess schema pull --ts-extensions` writes. TypeScript then needs `allowImportingTsExtensions: true`, or
`rewriteRelativeImportExtensions: true` where it writes JavaScript files.
