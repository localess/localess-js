# @localess/schema — contributor notes

Programmatic schema definitions for the Localess headless CMS, with pure TypeScript type inference of content types — no codegen step.
Defines, validates, infers and exports only: no HTTP client, no CLI knowledge. `@localess/cli`'s `schema pull|push|diff|validate` commands
sync the definitions with a space ([`packages/cli/docs/schemas.md`](../packages/cli/docs/schemas.md)).

**Zero external dependencies** — its only `dependencies` entry is `@localess/model`, itself dependency-free. One of three root packages
(`@localess/model`, `@localess/richtext`, `@localess/schema`). Built with Vite in library mode, one entry, ESM-only
([ADR 015](decisions/015-esm-only-packages.md)). → [ADR 008](decisions/008-schema-package.md),
[ADR 009](decisions/009-shared-model-package.md)

**The user-facing reference is not here.** It ships inside the npm package and lives in [`packages/schema/docs/`](../packages/schema/docs),
indexed by [`packages/schema/AGENTS.md`](../packages/schema/AGENTS.md) (ADR 014). Change the API docs there, not in this file, so there is
one copy:

| Topic                                                                                           | File                                                           |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `defineSchema`, `defineEnum`, `defineField`, `defineConfig`, ids and names, by-value references | [`defining.md`](../packages/schema/docs/defining.md)           |
| Every field kind, its options and its inferred type                                             | [`field-kinds.md`](../packages/schema/docs/field-kinds.md)     |
| `InferContent`, `InferContentData`, `InferEnum`                                                 | [`inference.md`](../packages/schema/docs/inference.md)         |
| Every `validate()` rule; `toSchemaExport`                                                       | [`validation.md`](../packages/schema/docs/validation.md)       |
| Every export                                                                                    | [`api-reference.md`](../packages/schema/docs/api-reference.md) |

`node scripts/verify-agent-docs.mjs schema` (after `npm run build:schema`) fails when a link or anchor breaks, a doc file is missing from
the index, the inlined part of `AGENTS.md` goes over 4096 bytes, or an export is not mentioned anywhere in the docs.

## Source layout

| Path              | What it is                                                                             |
| ----------------- | -------------------------------------------------------------------------------------- |
| `src/define.ts`   | `defineSchema`, `defineEnum`, `defineField`, `defineConfig` and the authoring types    |
| `src/infer.ts`    | `InferContent`, `InferContentData`, `InferEnum`                                        |
| `src/validate.ts` | `validate()`: the id/name patterns, reserved names, length limits and reference checks |
| `src/export.ts`   | `toSchemaExport()`: the config as the Management API's `SchemaExport[]`                |

`src/index.ts` names its own exports one by one and re-exports every `@localess/model` type with `export type * from '@localess/model'`, so
a user of this package needs no import from `@localess/model`.

## Design decisions

- **`const` generics, no codegen.** `defineSchema`/`defineEnum`/`defineField` are near-identity functions whose `const` type parameters keep
  ids, field names and enum values as literals, which `infer.ts` walks. Wire enum values (`'root' | 'node' | 'enum'`, `'text' | …`) match
  the backend exactly, so a definition is near-identical to the server's `SchemaExport`.
- **By-value references are normalized at runtime, kept literal in types.** `defineSchema` turns `source: ButtonType` / `schemas: [Button]`
  into ids; the type keeps the literal id so inference can resolve it against the config.
- **Duplicates throw; everything else is a `validate()` issue.** A duplicate field name or schema id is a programming error, caught when the
  module loads; authoring rules are data, reported with codes. `validate()` reports both too (`field/duplicate-name`,
  `schema/duplicate-id`), for a config built from plain objects, which `schema validate` loads by shape without going through
  `defineSchema`.
- **The excess-property limitation.** TypeScript does not excess-property-check object literals inside an array passed through a
  `const`-inferred generic parameter. `defineSchema` types `fields` as `TFields & StrictFields<TFields>`, which makes each key a field's
  kind does not declare `never`; `defineField` infers `kind` first, narrows `SchemaFieldInput` to one member with `Extract`, and checks the
  remaining properties against it as a separate `const` generic, with the same `never` keys (`OnlyKeysOf`). `DeprecationRules` adds the
  rules of `deprecated` to both. See ADR 008.
- **Type-level tests.** `vitest.config.mts` enables `typecheck` for `src/**/*.test-d.ts`; they use `expectTypeOf` and `// @ts-expect-error`.

The step-by-step for adding a field kind (model, define, infer, validate, tests, the CLI's generator and pull emitter) is in
[`packages/schema/CONTRIBUTING.md`](../packages/schema/CONTRIBUTING.md).
