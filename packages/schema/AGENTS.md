# `@localess/schema`: guide for coding agents

Localess schemas as TypeScript code: define `root` documents, `node` blocks and `enum` option sets, infer the
content types from them with no code generation, and validate them before `@localess/cli` pushes them
to a space. This guide and the `docs/` folder next to it ship with the package, so they describe the
installed version. Prefer them to what you remember. Paths in this file, such as `docs/defining.md`,
are relative to the folder that holds it: the installed package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Pick the export

| To | Use |
|---|---|
| Define a document type or a block | `defineSchema({ id, type: 'root' \| 'node', fields })` |
| Define an option set | `defineEnum({ id, values })` |
| Define one field, checked against its kind | `defineField({ name, kind, ... })` |
| Collect every schema into the file the CLI reads | `defineConfig({ schemas })`, exported from `schemas/index.ts` |
| Type content fetched from Localess | `InferContent<typeof Page, typeof config>`, `InferContentData<typeof config>` |
| Check a config (schemas, not fetched content) without the network | `validate(config)`, or `npx @localess/cli schema validate` |
| Push, pull or diff against a space | `@localess/cli`: `schema push`, `schema pull`, `schema diff` |

## Rules

- **Schema ids:** a letter first, then letters, digits, `-`, `_` or `.`, a letter or digit last, 2-50
  characters (`HeroBanner`). An id's type name is its PascalCase (`-`, `_`, `.` separate words):
  `hero-banner` and `HeroBanner` both take `HeroBanner`, so only one can exist (`herobanner` neither: case is ignored). An id whose type
  name starts with `Localess` (`localess-hero`) is reserved: `docs/validation.md`.
- **Field names:** a lowercase letter first, then letters, digits or `_`, a letter or digit
  last, 2-50 characters, no `_i18n_` (`heroImage`); case-sensitive.
- **Run `tsc --noEmit` on the schema files**, which must be in the `include` of `tsconfig.json`. A property of the wrong kind (`maxLength` on a `number`)
  is a compile error, but the CLI loads the files without checking types, and `validate()` misses it.
- **Reference schemas by value**, `source: ButtonType` and `schemas: [Button]`, so a typo or a renamed
  schema is a compile error. In a cycle (a block listing itself), use the id string: `schemas: ['MenuItem']`.
- **`schema`/`schemas` fields list `node` schemas only**, at least one; **`option`/`options` take an
  `enum` as `source`.** `translatable` is not allowed on `reference`, `references`, `schema`, `schemas`.
- **Every schema a field references must be in `defineConfig({ schemas })`.** Duplicate schema ids or
  field names throw when the module loads.
- **With schemas in code, type content with `InferContent`**, not `type generate`; generated types are
  for schemas modelled in the Localess app.
- **Import schemas into app code with `import type`** (`import type { Page } from './schemas/page'`;
  `typeof` works on it), and install `@localess/schema` as a dev dependency. A plain import that
  `verbatimModuleSyntax` keeps can put the schema files in the bundle. Make it a dependency only when app
  code reads a definition at run time (`Size.values`).
- **A push sends each schema whole and never deletes one in use**: a field removed in code leaves the
  schema, a renamed one is a new, empty field, and no content is migrated. Mark a field,
  enum value or schema `deprecated: true` (Localess 5.4.0+) until its content is moved, then remove it:
  `docs/defining.md`. With pulled files,
  `schema pull` before a push.

## Docs

Open only the file the task needs.

| File | Read it to |
|---|---|
| `docs/defining.md` | write schemas, enums and fields; by-value references; the file layout `schema pull` writes |
| `docs/field-kinds.md` | look up a field kind's options and the type it infers |
| `docs/inference.md` | type fetched content with `InferContent`, `InferContentData`, `InferEnum` |
| `docs/validation.md` | read a `validate()` issue code; export the wire format with `toSchemaExport` |
| `docs/api-reference.md` | look up every export |
