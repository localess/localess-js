# Contributing to @localess/schema

Programmatic Localess schema definitions with pure type inference. **Zero dependencies beyond `@localess/model`** — `package.json`'s only
`dependencies` entry is `@localess/model`, itself zero-dependency (ADR 007, extended by ADR 008 and ADR 009).

## Module map

| File              | Responsibility                                                                                                                                                                                                                                                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/define.ts`   | `defineEnum`, `defineSchema`, `defineField`, `defineConfig` — near-identity functions; `defineSchema` performs the by-value ref normalization. Also the authoring types `EnumDefinition`, `ComponentDefinition`, `SchemaDefinition`, `LocalessSchemaConfig`, `SchemaFieldInput`, `EnumDefinitionInput`, `ComponentDefinitionInput` |
| `src/infer.ts`    | `InferContentData`, `InferContent`, `InferEnum` — the type-level content inference machinery                                                                                                                                                                                                                                       |
| `src/validate.ts` | `validate()` — non-throwing authoring-rule checks (patterns, reserved names, length limits, reference resolution)                                                                                                                                                                                                                  |
| `src/export.ts`   | `toSchemaExport()` — pure mapping from a config to the `SchemaExport[]` wire format                                                                                                                                                                                                                                                |

`src/index.ts` is the only barrel; every other file has one responsibility.

Output: `dist/index.js` (ES module only, [ADR 015](../../docs/decisions/015-esm-only-packages.md)) and its `.d.ts` files. Relative imports
carry a `.js` extension (`from './define.js'`), which the `NodeNext` tsconfig enforces.

## The zero-dependency rule

Never add an entry to `dependencies` beyond `@localess/model` in `packages/schema/package.json`. If a compelling external library is ever
needed, raise it for discussion first — the bar is high (ADR 002). `devDependencies` are fine. This package must never import from
`@localess/client` or `@localess/cli` in `src/`. Content value types (`ContentAsset`, `ContentLink`, `ContentReference`, `ContentRichText`)
come from `@localess/model`, a separate zero-dependency package — importing from it is expected and not a boundary violation.

## Wire format fidelity

Every string literal in `@localess/model`'s `src/schema.ts` (`SchemaType`, `SchemaFieldKind`, `AssetFileType`) must match the Localess
backend's enum values exactly (`packages/shared/src/models/schema.model.ts` in the Localess repo) — `defineSchema` output is meant to be
near-identical to the backend's `SchemaExport`, modulo by-value refs. Don't rename or reshape these without checking the backend contract
and `docs/decisions/008-schema-package.md`.

## Adding a field kind

1. Add the type to `@localess/model`'s `src/schema.ts` (intersect `SchemaFieldBase`, add to the `SchemaField` union and `SchemaFieldKind`
   literal union) — see `packages/model/CONTRIBUTING.md`. This package imports it from `@localess/model` and re-exports every model type
   with `export type * from '@localess/model'`; it declares no model type itself.
2. If the field has a by-value-ref-capable property (like `source` or `schemas`), extend `FieldInputOf` (authoring input) and
   `NormalizeField` (result type) in `src/define.ts`, and the runtime normalization loop in `defineSchema`. `defineField` needs no change —
   it derives its per-kind shape from `SchemaFieldInput` via `Extract<..., { kind: TKind }>`.
3. Add the `FieldValue` branch in `src/infer.ts` mapping the kind to its inferred TS type.
4. Add any kind-specific rule to `src/validate.ts` if the kind has authoring constraints beyond the base ones (give it a `code` in the
   existing `schema/`, `enum/`, `field/` namespaces and list it in the `validate()` table in `docs/validation.md`).
5. Add the kind's row to `FIELD_KINDS` in `src/field-kinds.test.ts`: whether it is translatable and can be a `previewField`, its range keys,
   and its own properties. Until it has one, `field-kinds.test-d.ts` fails to compile; the row then checks `validate()`, `toSchemaExport()`
   and the accepted properties for the kind, and `field-kinds.test-d.ts` needs its inferred type in `Values`. Add cases to the type tests
   (`models.test-d.ts`, `define.test-d.ts`, `define-field.test-d.ts`, `infer.test-d.ts`) and runtime tests (`define.test.ts`,
   `define-field.test.ts`, `validate.test.ts`, `export.test.ts`).
6. Update the agent docs: the field-kind table in `docs/field-kinds.md`, any new rule in `AGENTS.md`, and the per-kind table in
   `packages/model/docs/schema-wire-model.md`. `node scripts/verify-agent-docs.mjs schema` (after `npm run build:schema`) fails when an
   export is not documented.
7. Update the CLI's `type generate` mapping (`packages/cli/src/commands/type/generate/generator.ts`) so both type-generation paths agree,
   and the CLI's pull emitter (`packages/cli/src/commands/schema/pull/emitter.ts`) so pulled definitions round-trip. Add a field of the
   kind, with every property it takes, to `EVERY_KIND` in `packages/cli/src/commands/schema/field-kinds.test.ts`: it checks that the pulled
   files load back unchanged and compile, and that `type generate` gives exactly the types `InferContent` infers.

## Keeping schemas out of app bundles

Apps use their schema files for types only, so `@localess/schema` can stay a dev dependency. An app that imports a schema without
`import type` (kept by `verbatimModuleSyntax`) would still bundle it: `defineEnum`, `defineField`, `defineSchema` and `defineConfig` carry
`/* @__NO_SIDE_EFFECTS__ */`, so a bundler that honours it (Rollup, Rolldown, and so Vite) drops a call whose result is unused, and with it
the schema file. Give a new exported `define*` function the annotation too. `src/tree-shaking.test.ts` bundles such an app against `dist/`
(run `npm run build:schema` first) and checks the schemas are left out, and that the same bundle without the annotation keeps them.

## Type-level testing

The build runs `npm run typecheck` (`tsc --noEmit`, tests included) first: vitest strips types, so a type error in a test would otherwise
pass unnoticed.

Type correctness of the inference itself is enforced with vitest's `typecheck` mode (`vitest.config.mts` sets `typecheck.enabled: true`,
scanning `src/**/*.test-d.ts`). Use `expectTypeOf` and `// @ts-expect-error` — these files are TypeScript-as-testrunner, not just
documentation. Keep them alongside the corresponding runtime `*.test.ts` file for the same module.

## Wrong-kind properties and `deprecated`: `OnlyKeysOf` and `DeprecationRules`

TypeScript does not excess-property-check object literals inside a `const`-inferred generic array parameter, so `defineSchema` types its
`fields` as `TFields & StrictFields<TFields>`: every key of an element that its `kind` does not declare becomes `never` (`OnlyKeysOf`), and
a bare `maxLength` on a `number` field fails to compile (ADR 008). A field typed as the whole `SchemaFieldInput` union passes, since `keyof`
a union keeps only the common keys.

`defineField` (`src/define.ts`) does the same for one field: it infers `kind` first, narrows the 18-member union to one member via
`Extract<SchemaFieldInput, { kind: TKind }>`, then constrains a _separate_ `const` generic for the remaining properties against that single
shape, with `OnlyKeysOf` once more, since a `const` generic that matches one property of the shape lets any other through — while
`name`/`kind`/ `source`/`schemas` keep their literal types (which `infer.ts` depends on). Runtime it is an identity function; by-value ref
normalization stays in `defineSchema` only, so a field behaves the same whether or not it was wrapped.

`DeprecationRules` is added to both, for the two rules of `deprecated` (not together with `required: true`; a `deprecatedDescription` only
with `deprecated: true`). It is `unknown` unless a rule is broken: an optional property in it would refuse every literal without one. The
error types are named for the compiler's message (`DeprecatedFieldCannotBeRequired`). A schema and an enum take the message unless
`deprecated` is known to be off (`MessageOf`), so that a definition typed as a whole, or a spread of one, fits. The rules are not a union in
`@localess/model`: a field whose `kind` is a variable would fit neither side of it.

What a push sends is `storedSettings` in `src/export.ts`, the same as the platform's, and `KIND_SETTINGS` in `src/validate.ts` is what a
kind has there: `e2e/mock-server/schema-sync.test.mts` compares both with the platform's code.

Keep these invariants when touching it:

- `defineSchema` must keep accepting raw literals and `defineField(...)` results interchangeably in the same `fields` array — the wrapper is
  optional, never required (`define-field.test.ts`, `define-field.test-d.ts` pin both behaviors).
- Don't move normalization into `defineField`; the CLI's pull emitter emits `defineField(...)` calls with by-value refs and relies on
  `defineSchema` normalizing them.
- Any change to `SchemaFieldInput` flows into `defineField` automatically; re-run the type tests rather than hand-editing its generics.
