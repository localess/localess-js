# Localess + Schema

A backend-free look at `@localess/schema`, plus the CLI round-trip once you're ready to push to a real space.

## What this demonstrates

- **Authoring schemas in code**: `src/schemas/` defines a `ButtonType` enum, a `Button` `node`, a `Section` `node`, and a `Page` `root` with
  `defineEnum`/`defineSchema`/`defineConfig`, as pulled from a real space (see below). Every field uses `defineField` — optional, and the
  only way to get a compile error on a stray property from the wrong field kind. `Button.type` and `Page.buttons` use by-value refs
  (`source: ButtonType`, `schemas: [Button]`), which `defineSchema` normalizes to id strings while inference keeps the literal ids.
- **Every field kind**: `src/schemas/article.ts`, `card.ts` and `size.ts` are written by hand. `Article`, a second `root`, has a field of
  each of the 18 kinds, each with the constraints its kind takes (lengths, a number range, `minDate`, `minValues`/`maxValues`, a reference
  `path`, an asset `fileType`); `size`/`sizes` take the `Size` enum's values, `hero` takes a `Card`, and `sections` takes a `Section` or a
  `Card`. `Card` lists itself in `cards`, so cards nest to any depth; a self-reference is written as the id string `'Card'`, since a
  definition can't refer to itself by value. `npm run schema:validate` reports no issues for the seven schemas.
- **Schemas stay out of the app**: `@localess/schema` is a dev dependency, and `src/extract-example.ts`, standing in for app code, imports
  the schemas with `import type`, so none of them reach a bundle. `tsconfig.json` turns on `verbatimModuleSyntax`, as many app templates do:
  it keeps any import not written `import type`, so a plain `import { Page }` would bundle the schema files and need `@localess/schema` at
  run time. The schema files themselves import each other as values, to refer to a definition by value; only the CLI and `tsc` run them.
- **Extracting a real TypeScript type straight from the definition** — `src/extract-example.ts` uses `InferContent`/`InferContentData` to
  derive `PageContent`/`ButtonContent`/`ContentData` (and `ArticleContent`/`CardContent` for the every-kind schemas, with a hand-written
  `Article` showing what each kind infers to), then checks a **real, verbatim response body from `GET /content/{slug}`** against
  `Content<PageContent>` (from `@localess/model`) — proving the inferred types actually match what the live API returns. This is checked by
  `tsc` alone; no Localess account or network call is needed to prove the types are correct. Two things the real payload has that aren't
  modeled yet by `@localess/model` (a top-level `locale`, a legacy `schema` alongside every block's `_schema`) are called out in a comment
  rather than silently dropped. The rich-text `content` field is precisely typed against `@localess/richtext`'s `LocalessRichTextDocument` —
  `@localess/model`'s own `ContentRichText` is a deliberately loose placeholder, not meant for authoring (see
  `packages/richtext/docs/model.md`).
- **The CLI round-trip against a real space**: `schema validate`/`diff`/`push`/`pull`, and the CLI's own `type generate` — a _different_,
  server-driven way to get types (codegen from whatever's live on the server, for teams not using `@localess/schema`'s programmatic
  definitions). For the same schemas, both paths should produce equivalent shapes.

## Run it (no backend needed)

```bash
npm install
npm run check           # tsc --noEmit — verifies the schemas and extracted types compile
npm run extract:example # runs extract-example.ts and prints the example content
```

## Point it at your own Localess space

```bash
npm run localess:login
npm run schema:validate  # authoring-rule checks (patterns, reserved names, reference resolution)
npm run schema:diff      # preview what would change on the server
npm run schema:push      # push the seven schemas to your space
npm run schema:pull      # pull whatever's live on the server back into src/schemas/pulled
npm run localess:types   # generate src/localess.types.ts from the server's schemas
```

## Key files

| File                     | Shows                                                                                                                                                                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/schemas/*.ts`       | `defineEnum`/`defineSchema`/`defineField`/`defineConfig`; `button-type.ts`, `button.ts`, `page.ts` and `section.ts` are a real `schema:pull` output                                                                                                     |
| `src/schemas/article.ts` | A `root` with a field of every kind and its constraints; `card.ts` is a `node` that nests itself, `size.ts` the enum both use                                                                                                                           |
| `src/extract-example.ts` | `InferContent`/`InferContentData`, plus a real API response checked against `Content<PageContent>` and `LocalessRichTextDocument`                                                                                                                       |
| `src/schemas/pulled/`    | Output of `npm run schema:pull` — one generated file per schema plus an `index.ts` `defineConfig`, all using `defineField`. Regenerated on every pull; excluded from `npm run check` (see `tsconfig.json`), as is the generated `src/localess.types.ts` |

## Learn more

- [`@localess/schema` docs](https://github.com/localess/localess-js/blob/main/packages/schema/docs/defining.md)
- [`@localess/cli` docs](https://github.com/localess/localess-js/blob/main/packages/cli/docs/schemas.md)
