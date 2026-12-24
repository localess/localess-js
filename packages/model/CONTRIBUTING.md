# Contributing to @localess/model

Shared domain-model types, and pure helpers over them. **Zero dependencies** — `package.json` has no `dependencies` key at all, and that is
load-bearing (ADR 002, ADR 009): `@localess/client`, `@localess/richtext`, `@localess/schema`, `@localess/live-preview`, every framework
package, and `@localess/cli` all depend on this package, so it must never depend on any of them (or on anything else).

## Module map

One kebab-case file per model, each with a single responsibility, plus `src/index.ts` as the only barrel (`export *` from every file). Most
files hold exactly one type named after the file; two group closely related shapes: `src/content-data.ts` (`ContentData`,
`ContentDataSchema`, `ContentDataField`) and `src/schema.ts` (the whole schema wire model — `SchemaType`, `SchemaFieldKind`,
`AssetFileType`, `SchemaEnumValue`, `SchemaFieldBase`, the 18 per-kind `SchemaField*` types, `SchemaField`, `SchemaComponentExport`,
`SchemaEnumExport`, `SchemaExport`). See `docs/api-reference.md` for the full type list.

## Adding a new shared model

1. Add `src/<kebab-case-name>.ts` with a `type` alias and JSDoc on every public field. The package declares no `interface`: write
   `type X = A & { … }` where an interface would extend `A`.
2. Export it from `src/index.ts`, with a `.js` extension (`from './my-model.js'`): the package is ESM-only, and its tsconfig uses
   `NodeNext`, which rejects a relative import without one.
3. Add a construction smoke test to `src/index.test.ts` (one `it()` block constructing a valid value and asserting one field — these types
   have no runtime logic, so the test exists only as a regression trip-wire for the shape itself; it trips in `npm run typecheck`, which
   `npm run build` runs first, since vitest strips types). The schema wire model is the exception: its narrowing is type-tested in
   `packages/schema/src/models.test-d.ts` instead.
4. Document it in the package's `docs/` (the topic file, and `docs/api-reference.md`).
5. If the type is meant to replace a duplicate that exists elsewhere in the repo (the usual reason to add something here), update that
   package to import from `@localess/model` instead and delete its local copy — don't leave both.

## Changing the schema wire model (`src/schema.ts`)

Every string literal in `SchemaType`, `SchemaFieldKind`, and `AssetFileType` must match the Localess backend's enum values exactly —
definitions round-trip through `@localess/cli`'s `schema pull`/`push` without any mapping layer. Adding a field kind is a cross-package
change (new type here, then inference/validation/normalization in `@localess/schema` and the CLI's type generator and pull emitter); follow
the "Adding a field kind" checklist in `packages/schema/CONTRIBUTING.md`.

## Adding a helper

Only a pure function over this package's own types belongs here (see below). Put it in `src/<kebab-case-name>.ts` with a test next to it,
export it from `src/index.ts`, then re-export it from `@localess/client`'s `src/utils/index.ts` and from each framework package's utils
module (CLAUDE.md rule 7), add it to `AUTO_IMPORTED_COMPOSABLES` in `packages/nuxt/src/module.ts`, and document it in each package's docs
(`node scripts/verify-agent-docs.mjs` lists the ones whose docs do not mention it yet).

## What does NOT belong here

- Anything with runtime behavior beyond pure helpers over this package's own types (`findLink`, `findReference`, `findAsset`: no I/O, no
  state, no dependencies — ADR 009's amendment). Classes, I/O and caches stay out: `LocalessApiError`, for example, stays in
  `@localess/client`.
- Types specific to one package's internal implementation (e.g. CLI command option types, framework component prop types) — only genuinely
  cross-package wire/domain shapes belong here.

## Agent docs

The user-facing reference ships in the package: `AGENTS.md` (rules and a doc index) and `docs/*.md` (one file per topic), both in
`package.json` `files` (ADR 014). The part of `AGENTS.md` from its first `## ` heading stays under 4096 bytes: `localess agents-md` copies
it into users' projects. A new doc file goes in the `AGENTS.md` index and the README's documentation table. After `npm run build:model`,
check with:

```bash
node scripts/verify-agent-docs.mjs model   # from the monorepo root
```

It fails on a broken link or anchor, a doc missing from the index, the byte budget, or an export the docs never mention.
