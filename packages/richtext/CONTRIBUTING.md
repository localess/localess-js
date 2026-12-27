# Contributing to @localess/richtext

Framework-neutral rich text core. **Zero dependencies beyond `@localess/model`** — `package.json`'s only `dependencies` entry is
`@localess/model`, itself zero-dependency (ADR 007, extended by ADR 009). TipTap appears only in `devDependencies`, used exclusively by the
parity test. `ContentRichText` (used in `src/model.ts`'s `LocalessRichTextInput`) is re-exported from `@localess/model`, not declared
locally — see ADR 009.

## Module map

| File                                                             | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/model.ts`                                                   | typed node/mark unions, input union, renderer prop types                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/render-map.ts`                                              | declarative default render table (`NODE_RENDER_MAP`, `MARK_RENDER_MAP`, `resolveHeadingTag`)                                                                                                                                                                                                                                                                                                                                                       |
| `src/normalize.ts`                                               | input flattening + opt-in `_key` injection                                                                                                                                                                                                                                                                                                                                                                                                         |
| `src/arrange-content.ts`                                         | a node's children as rendered: a table's `thead`/`tbody`, a cell without its lone `<p>`, an image alone in its paragraph without the `<p>`, an image of an asset with its address, an image without a usable `src` as its `alt`; run by `normalizeInput` and `renderRichTextToHtml`                                                                                                                                                                |
| `src/inline-nodes.ts`                                            | `isInlineNode` — the nodes that carry marks and are folded by `buildMarkTree`                                                                                                                                                                                                                                                                                                                                                                      |
| `src/marks.ts`                                                   | `buildMarkTree` — adjacent-mark merging (ProseMirror serializer semantics), around text, images and line breaks                                                                                                                                                                                                                                                                                                                                    |
| `src/usable-marks.ts`                                            | the marks of a node to render: drops non-marks and links without a usable `href`                                                                                                                                                                                                                                                                                                                                                                   |
| `src/attrs.ts`                                                   | `processAttrs` — single attribute-normalization point; `sanitizeElement` — checked node/mark handed to string renderers; `componentProps` — flat props handed to component renderers; `resolveAttributes`/`mergeAttributes` — what the `attributes` option adds; `resolveOverride` — finds a custom renderer                                                                                                                                       |
| `src/escape.ts`                                                  | `escapeHtml`, `escapeAttr`, `sanitizeUrl`                                                                                                                                                                                                                                                                                                                                                                                                          |
| `src/tree.ts`                                                    | `buildRichTextTree` — content, overrides and attributes resolved into text, elements and components, for template-based frameworks                                                                                                                                                                                                                                                                                                                 |
| `src/warn-unknown.ts`, `src/attribute-name.ts`, `src/is-node.ts` | internal helpers the renderers share                                                                                                                                                                                                                                                                                                                                                                                                               |
| `src/editor-shape.ts`                                            | what both parsers use to keep to the editor's content rules: the blocks a node cannot go without, each mark once                                                                                                                                                                                                                                                                                                                                   |
| `src/entities.ts`                                                | character references, for both parsers                                                                                                                                                                                                                                                                                                                                                                                                             |
| `src/render-html.ts`                                             | reference HTML renderer with overrides + loop prevention                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/parse-common.ts`                                            | parser options/result types, `RichTextParseError`, the unsupported-element tracker, all but `emptyDocument` for the HTML parser                                                                                                                                                                                                                                                                                                                    |
| `src/html-parser/`                                               | `parseHtmlToRichText` (tokenizer + model builder), published as the subpath export `./html-parser`                                                                                                                                                                                                                                                                                                                                                 |
| `src/markdown-parser/`                                           | `parseMarkdownToRichText` (block, table and inline parsers), published as the subpath export `./markdown-parser`                                                                                                                                                                                                                                                                                                                                   |
| `src/test-utils/fixtures.ts`                                     | shared fixture corpora (`richTextFixtures`, `richTextAttributesFixtures`, `richTextAssetFixtures`), published as the subpath export `./test-utils` via `src/test-utils/index.ts`                                                                                                                                                                                                                                                                   |
| `src/index.ts`                                                   | barrel — `export *` from every module above except the internal `arrange-content.ts`, `editor-shape.ts`, `entities.ts`, `is-node.ts`, `usable-marks.ts`, `warn-unknown.ts` and `attribute-name.ts`, `test-utils`, the two parser directories and `parse-common.ts`, so new exports in those files are public automatically; `parse-common.ts` is listed name by name (the error and the parse types), because it also holds the parsers' internals |

Every module has a sibling `*.test.ts`; `src/fixtures.test.ts` runs the corpus against `renderRichTextToHtml` and
`src/tiptap-parity.test.ts` runs the `parity: true` subset against TipTap. Build `@localess/model` first (`npm run build:model`) before
running the tests.

## Parity is normative

`src/tiptap-parity.test.ts` asserts `renderRichTextToHtml` byte-identical to TipTap's `generateHTML` (the Localess editor's exact extension
list) for every `parity: true` fixture. If a change breaks parity on formatting, change **our output** (and the fixtures) to match
`generateHTML` — never weaken the test. The only permitted divergences are security ones (`sanitizeUrl`), an `alt` on every image, tables (a
`<thead>`, no `<p>` around a cell's only paragraph, no `<colgroup>`; ADR 007), an image alone in its paragraph (no `<p>`), and the empty
paragraph a list item starts with before another block (left out), recorded as `parity: false` fixtures.

The same file checks that what both parsers give, for every nesting of elements, is valid for the editor's schema
(`schema.nodeFromJSON(doc)`, then `.check()`): the editor opens a document with an unknown node as empty, and misplaced content breaks
editing it.

Escaping floor (security invariant, never relax): text escapes `& < >`; attribute values escape `& " < >`.

## Adding a node or mark type

1. Extend the union in `src/model.ts`. The rich text editor of Localess must have the node first: it opens a document with an unknown node
   as empty, and a parsed document may be stored in a field.
2. Add the render spec to `src/render-map.ts` (attrs attach to the element carrying `content: true`).
3. Add attr handling to `src/attrs.ts` if the type has attributes.
4. Add fixtures (`parity: true`) to `src/test-utils/fixtures.ts` — they automatically run against the core, the parity test, and every
   framework package's renderer.
5. Update the native walkers: `packages/react/src/core/richtext.ts` and `packages/vue/src/richtext.ts` (usually no change — they read the
   render map — but verify with the framework fixture tests). Svelte, Astro and Angular walk `buildRichTextTree`'s result. Angular needs an
   `ng-template` for a new tag, in `packages/angular/src/components/localess-rich-text.component.ts`; the others need no change, but their
   fixture tests run the new fixtures.
6. Update the agent docs here: the node and mark tables in `docs/model.md` and `docs/rendering.md`, and `docs/api-reference.md` for a new
   export (see "Agent docs" below).

If the node set grows past ~15 types, revisit ADR 007's note about switching to TipTap-schema codegen for the render map.

## Build

```bash
npm run build:richtext
# or from packages/richtext/
npm run build
```

`vite.config.mts` builds four library entries: `src/index.ts` → `dist/index.{js,d.ts}`, and
`src/{test-utils,html-parser,markdown-parser}/index.ts` → `dist/{test-utils,html-parser,markdown-parser}/index.{js,d.ts}`, ES modules only
([ADR 015](../../docs/decisions/015-esm-only-packages.md)), wired to the `.`, `./test-utils`, `./html-parser` and `./markdown-parser`
`exports` in `package.json`. Framework packages' tests import the fixtures from `@localess/richtext/test-utils`, so this package must be
built before running theirs.

The build runs `npm run typecheck` (`tsc --noEmit`, tests included) first: vitest strips types, so a type error in a test would otherwise
pass unnoticed.

Write relative imports with a `.js` extension (`from './model.js'`); the `NodeNext` tsconfig rejects one without. The tsconfig lists
`"types": ["node"]` for the `process.env.NODE_ENV` checks that silence warnings in production: TypeScript 6 no longer loads `@types/node` by
default, and the declarations build, which skips the tests, would otherwise report `process` as unknown.

## Consumers' import boundary

Framework packages import this package only from designated files (see each package's CONTRIBUTING.md): react `src/core/richtext.ts`, vue
`src/richtext.ts`, svelte `src/lib/components/LocalessRichText.svelte`, astro `src/richtext.ts`, angular `src/pipes/rich-text.pipe.ts` +
`src/components/localess-rich-text.component.ts`; model types re-export through each package's models barrel.

## Agent docs

The user-facing reference ships in the package: `AGENTS.md` (rules and a doc index) and `docs/*.md` (one file per topic), both in
`package.json` `files` (ADR 014). The part of `AGENTS.md` from its first `## ` heading stays under 4096 bytes: `localess agents-md` copies
it into users' projects. A new doc file goes in the `AGENTS.md` index and the README's documentation table. After `npm run build:richtext`,
check with:

```bash
node scripts/verify-agent-docs.mjs richtext   # from the monorepo root
```

It fails on a broken link or anchor, a doc missing from the index, the byte budget, an export the docs never mention (every entry point's,
including the parsers' and `test-utils`'), or a subpath of `exports` the docs never name.
