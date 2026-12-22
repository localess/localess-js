# @localess/richtext — contributor notes

The framework-neutral rich text layer: typed node and mark unions for the Localess editor's TipTap JSON, the HTML renderer, the helpers
native renderers are built from, the HTML and Markdown parsers, and the shared fixture corpus. **Zero dependencies beyond
`@localess/model`**, never `@localess/client`; browser-, server- and edge-safe. Built with Vite in library mode, ESM-only
([ADR 015](decisions/015-esm-only-packages.md)), four entries: `.`, `./html-parser`, `./markdown-parser`, `./test-utils`. See
[ADR 007](decisions/007-shared-richtext-package.md) and [ADR 009](decisions/009-shared-model-package.md) for the why.

**The user-facing reference is not here.** It ships inside the npm package and lives in
[`packages/richtext/docs/`](../packages/richtext/docs), indexed by [`packages/richtext/AGENTS.md`](../packages/richtext/AGENTS.md) (ADR
014). Change the API docs there, not in this file, so there is one copy:

| Topic                                                                                     | File                                                             |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `renderRichTextToHtml`, the node-to-HTML table, link checking, escaping, custom renderers | [`rendering.md`](../packages/richtext/docs/rendering.md)         |
| Node and mark types, `LocalessRichTextDocument` vs `ContentRichText`                      | [`model.md`](../packages/richtext/docs/model.md)                 |
| The parsers, their subsets, the `unsupported` report, round-tripping                      | [`parsing.md`](../packages/richtext/docs/parsing.md)             |
| Walker helpers, the render map, the fixtures                                              | [`walkers.md`](../packages/richtext/docs/walkers.md)             |
| Every export                                                                              | [`api-reference.md`](../packages/richtext/docs/api-reference.md) |

`node scripts/verify-agent-docs.mjs richtext` (after `npm run build:richtext`) fails when a link or anchor breaks, a doc file is missing
from the index, the inlined part of `AGENTS.md` goes over 4096 bytes, an export is not mentioned anywhere in the docs, or a subpath of
`exports` is never named.

The module map and the step-by-step for adding a node or mark type are in
[`packages/richtext/CONTRIBUTING.md`](../packages/richtext/CONTRIBUTING.md).

## Design decisions

- **No TipTap at runtime.** The editor's JSON is modelled as plain types and rendered by a hand-written renderer. TipTap is a
  `devDependency`, used only by `src/tiptap-parity.test.ts`, which asserts byte-identical output to `generateHTML` (the editor's extension
  list) for every `parity: true` fixture. **Parity is normative:** a formatting difference is fixed in our output, never by loosening the
  test. The only allowed differences are security ones (`sanitizeUrl`), an `alt` on every image, tables (a `<thead>`, no `<p>` around a
  cell's only paragraph), an image alone in its paragraph (no `<p>`), and the empty paragraph before another block in a list item (left
  out), kept as `parity: false` fixtures.
- **A closed model.** The unions hold what the rich text editor produces, nothing else: it opens a document with an unknown node as empty,
  and a parsed document may be stored in a field. A test checks what the parsers give, for every nesting of elements, against the editor's
  schema. Unknown types are skipped with a warning (once per type per call, silent in production), and a custom renderer keyed by an unknown
  type string is the forward-compatibility seam. Past ~15 node types, revisit ADR 007's note about generating the render map from the TipTap
  schema.
- **One algorithm, many renderers.** `normalizeInput`, `buildMarkTree`, `processAttrs`, `sanitizeElement`, `componentProps`,
  `resolveAttributes`, `resolveOverride` and the render maps encode every rule once; React and Vue walk the content with them, Svelte, Astro
  and Angular walk `buildRichTextTree`'s result, which has them applied; `renderRichTextToHtml` is for strings. Every renderer runs the
  fixture corpus from `./test-utils`, a separate entry so fixtures never reach a bundle.
- **Escaping floor (never relax):** text `& < >`, attributes `& " < >`, link `href`s through the `sanitizeUrl` allowlist after WHATWG-style
  normalization. A link without a usable `href` renders as its text. Custom renderers receive `sanitizeElement`'s copy (strings) or
  `componentProps` (components), so they never see a raw `href`, and content of an unknown type never becomes props.
- **The HTML parser reports, not just warns.** It returns `{ doc, unsupported }`, so a migration can show "347 figures were unwrapped"
  before writing. The Markdown parser keeps what it does not know as text and has nothing to report. They are subset parsers, hand-written
  so they behave the same everywhere with no dependency; differential tests against `happy-dom` and `markdown-it` cover the supported
  subsets, and a round-trip test covers render → parse → render.
- **Framework packages import this one in designated files only** (CLAUDE.md rule 7): react `src/core/richtext.ts`, vue `src/richtext.ts`,
  svelte `src/lib/components/LocalessRichText.svelte`, astro `src/richtext.ts`, angular `src/pipes/rich-text.pipe.ts` and
  `src/components/localess-rich-text.component.ts`, re-exporting the model types through their models barrels so apps never import
  `@localess/richtext` directly.
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md)), which replaced the `SKILL.md` of
  4.x.
