# ADR 007 — Shared `@localess/richtext` package

**Status:** Accepted (2026-08-31). Supersedes the "Simpler rich text / fixed extension set, no per-node customization" position in ADR 006.

**Amended by [ADR 009](009-shared-model-package.md) (2026-09-02):** `@localess/richtext` now has exactly one dependency, the
itself-zero-dependency `@localess/model` package, and re-exports its `ContentRichText` type instead of declaring a structural copy
(`ContentRichTextLike` was removed). The root tier is now `@localess/model`, `@localess/richtext`, `@localess/schema` (ADR 008), and
`@localess/cli` depends on `@localess/client`, `@localess/model`, and `@localess/schema`. The text below is preserved as written at the
time.

## Decision

Rich text rendering moves into a new root package, `@localess/richtext`, with **zero dependencies** — not even `@localess/client` (its input
type accepts client's `ContentRichText` structurally). The dependency graph gains a second root: framework packages (`react`, `vue`,
`svelte`, `astro`, `angular`) depend on both `@localess/client` and `@localess/richtext`; `@localess/cli` depends on client only; the two
roots never depend on each other or anything else.

The package exports a typed node model (exactly the node/mark set the Localess Studio TipTap editor can produce), a hand-written declarative
render map, pure helpers (input normalization, adjacent-mark merging, attribute normalization, HTML escaping, URL protocol-allowlist
sanitization), a reference HTML-string renderer with a full per-type override map (loop-prevention contract: a custom renderer receives
pre-rendered `children` and a `context.renderers` with its own type unset), and a fixture corpus shipped as `@localess/richtext/test-utils`.

React and Vue render natively (ReactNode / VNode walkers built from the same helpers); Svelte, Astro, and Angular render through the HTML
renderer. TipTap is a devDependency only, used by a parity test asserting byte-identical output to `generateHTML` with the CMS's exact
extension list.

## Why

- TipTap (+ ProseMirror) was a runtime dependency in five packages purely to serialize JSON to HTML; the CMS's node set is 8 nodes and 6
  marks.
- Five near-duplicate renderers with three engines and incompatible APIs (`ReactNode` / `string` / `ComputedRef` / one-shot `Readable` /
  `Promise`).
- No customization: consumers could not swap `<a>` for a router link (ADR 006's fixed-set stance, now superseded).
- The shared fixture corpus makes cross-framework output identity a tested property instead of a convention.

## Why hand-written render map (not codegen)

With 8 node types and 6 marks, a 40-line table is clearer than build-time TipTap-schema codegen. The parity test guards drift against the
CMS. If the node set grows past ~15, adopt Storyblok-style `toDOM()`-flattening codegen.

## Deliberate differences from TipTap output

`sanitizeUrl` strips non-allowlisted URL schemes (`javascript:`, `data:`, …) from link hrefs — TipTap escapes but keeps them. Fixtures
marked `parity: false` document every intentional divergence.

## Forward compatibility

Unknown node/mark types are skipped with a dev-only warning unless a custom renderer for that type string is provided. A future CMS
"embedded schema" node plugs in as a resolver per framework — no core change required.

## Migration (clean break, pre-1.0)

Removed: `renderRichTextToReact` (react), `localessRichText` store (svelte), `llRtToHtml` / `RichTextToHtmlPipe` (angular). Re-implemented,
signature changed: `useLocalessRichText` (vue, now returns VNodes; `useLocalessRichTextHtml` covers the string case). Kept as alias:
`renderLocalessRichTextToHtml` (astro). New everywhere: `LocalessRichText` component and per-framework `renderRichText` /
`renderRichTextToHtml`.

---

## Amendment — 2026-09-06 (F17)

The package now **parses as well as renders**. `@localess/richtext/html-parser` and `/markdown-parser` produce a `LocalessRichTextDocument`
from HTML or Markdown.

This does not change the ADR's reasoning — it strengthens it. The argument for a shared package was that the rich text _format_ should have
exactly one owner rather than a copy per framework. Parsing is the same format knowledge in the opposite direction: the parsers must be the
precise inverse of the renderer, share its `sanitizeUrl` allowlist, and target the same closed node/mark set. Putting them anywhere else
would mean duplicating the model or creating a sibling-to-sibling dependency.

**The zero-dependency constraint held.** `packages/richtext/package.json` still has exactly one `dependencies` entry. Storyblok's
equivalents are built on TipTap and `markdown-it` as _production_ dependencies; both parsers here are hand-written against the closed model,
which is small enough to make that practical. `happy-dom` and `markdown-it` are devDependencies used only for differential tests — the same
pattern TipTap already had for the parity test.

**Both parsers are documented subsets.** Not HTML5-conformant, not CommonMark. The model has no tables, images, or blockquotes, so most of
either spec maps to nodes that do not exist. A hand-written HTML tokenizer was chosen over branching on `DOMParser` so behaviour is
identical across browsers, Node, and edge runtimes.

---

## Amendment — 2026-12-22 (custom renderers)

- **Component renderers get flat props.** In `@localess/react` and `@localess/vue` a renderer receives `componentProps(element)`: `href`,
  `target`, `rel` and `class` (`className` in React) for a link, `level` and `text` for a heading, and so on
  (`LocalessRichTextComponentProps`), instead of the stored node with `attrs` and `context`. So `props => <a {...props} className="link" />`
  works, and in Vue undeclared props fall through to the root element as valid attributes. `context.renderers` is gone there: React cannot
  pass a map holding server-side functions to a client component, so any such map failed the render.
- **Known types get a fixed set; an unknown type gets one `attrs` object.** Flat props invite spreading, and spreading whatever the content
  holds could set `dangerouslySetInnerHTML` or `innerHTML`.
- **An override applies at every depth.** Children were rendered with the map without the current type, so a list inside a custom list fell
  back to the default. Only `context.renderers`, which string renderers keep, leaves the type out.
- **A link without a usable `href` renders as its text**, in every renderer. It was `<a href="">`, which reloads the page when clicked.
- **`attributes` adds to the default element, `components` or `renderers` replaces it.** Most overrides only wanted a class, and rewriting
  the tag for it loses `target` and `rel`. One option works the same in every package, resolved by `resolveAttributes`, and
  `richTextAttributesFixtures` holds every renderer to the same output. A replaced type ignores `attributes`, so one of the two owns the
  element.
- **Svelte and Astro render natively too, from a resolved tree.** `buildRichTextTree` applies the marks, overrides and attributes and
  returns text, elements and components; `LocalessRichText.svelte` walks it with a recursive snippet, Astro's `RichTextNodes.astro` by
  calling itself. A template cannot call the helpers mid-way as React's and Vue's render functions do, and with the rules outside it, there
  is nothing in the template to get wrong. String `renderers` are gone from both components, since a string cannot hold a component with
  state or a click handler; `renderRichTextToHtml` is exported for feeds and emails.
- **Angular too, with children as a `TemplateRef` input.** `<ng-content>` would be the usual way, but Angular throws on the server (NG0503)
  for projected nodes of a component created in code when hydration is on. Rebuilding the content in the browser, as Storyblok's renderer
  does, loses component state on hydration and on every edit. A template hydrates, and the server's DOM is kept. The `llRichText` pipe keeps
  string `renderers`, since a pipe returns HTML.
- **The option is `components` where it takes components, `renderers` where it takes string functions.** Storyblok, react-markdown, MDX,
  Portable Text and Prismic use the same word for the same thing.
- **Keys are the names in the stored JSON, not HTML tags.** Markdown libraries key by tag; CMS and editor libraries (Storyblok, TipTap,
  Strapi, Payload, Contentful) by name. A name says what the content is, whatever renders it, tells inline `code` from `codeBlock`, and
  exists for `text` and for types with no tag. Headings are the exception, since styling differs per level: `h1` to `h6` work next to
  `heading`. No other tag is accepted, so there is one way to write each entry.

---

## Amendment — 2026-12-22 (tables, images and line breaks)

The Markdown editor of Localess keeps tables, images and line breaks, and writes an underline as `<u>`, but the parser had no node for them:
sites showed an image or an underline as source text and a table as a line of words per row. The model gains `table`, `tableRow`,
`tableHeader`, `tableCell`, `image` and `hardBreak`, with TipTap's names and shape.

- **The model is no longer exactly the rich text editor's.** That editor has none of these nodes, and TipTap opens a document with a node it
  does not know as an empty one, which the next save makes permanent. So a parser is told what the document is for: `target: 'display'`
  converts them, `target: 'field'` treats them as before. The defaults follow the main use of each parser, `display` for Markdown (a
  `markdown` field on a page) and `field` for HTML (importing content). When the rich text editor gets these nodes, `field` can convert them
  too.
- **Tables differ from TipTap's output, on purpose.** TipTap writes `<colgroup>`, puts the header row in `<tbody>`, and every cell's text in
  a `<p>`. We write a `<thead>`, which screen readers and styles rely on, and no `<p>` around a cell's only paragraph, whose margins nobody
  wants. Images and line breaks keep parity, except that an image always has an `alt`.
- **The arranging is one step, before any renderer.** `normalizeInput` groups the rows, unwraps the cells and replaces an image without a
  usable `src` by its `alt`, so no renderer has a rule of its own for tables.
- **Alignment is the `align` attribute**, as in GitHub's specification, not a `style`: it needs no conversion for React and no exception in
  a content security policy.
- **An image alone in its Markdown paragraph is a block**, where CommonMark puts it in a `<p>`. A component for it can then render a
  `<figure>`, which a `<p>` cannot hold: the browser would close the `<p>`, and hydration would fail.
- **Task lists stay out.** Their text is readable as it is, and they need two more nodes in every renderer.

---

## Amendment — 2026-12-22 (images of an asset)

The rich text editor of Localess offers images from the asset library. They are stored as a reference, `attrs.asset` of an `image`, not as
an address.

- **A reference, because Localess tracks it.** An object `{ kind: 'asset', uri }` anywhere in the content counts as a use of the asset, is
  rewritten when a space is imported elsewhere, and survives a change of domain. An address in `src` does none of that.
- **The renderer takes a function, `assetLink`.** This package does not know the origin or the space, and does not depend on
  `@localess/client` (ADR 005). The client's `assetLink` has that shape. Each framework package's component passes its own by default, so an
  app sets nothing up.
- **The arranging step puts the address in `src`.** Every renderer, the URL check and the fall back to `alt` then work as for any image.
- **A component gets `asset` next to `src`,** for a `srcset`. It is an object, so a component that spreads its props has to take it out, as
  it does `level` and `text` of a heading.
- **`assetLink` over `src`,** when an image has both: the reference is what the editor picked.

---

## Amendment — 2026-12-22 (tables, images and line breaks in rich text fields)

The rich text editor of Localess now has tables, images and line breaks, so a field can hold every node of the model. This replaces two
points of the amendments above.

- **`target` is gone.** One document serves a page and a field, and the model is again exactly the rich text editor's. The option was never
  released. `parseMarkdownToRichText` has nothing left to report: what it does not know stays as text. It takes no options and returns
  `{ doc }`; `unsupported` belongs to the HTML parser.
- **A parsed document has the editor's shape.** An image is inline there, so one on its own goes inside a paragraph, and an empty cell holds
  an empty paragraph. ProseMirror opens a document that breaks these rules without a word and then misbehaves on edits, so
  `src/tiptap-parity.test.ts` checks the parsers against the editor's schema.
- **The `<p>` around an image that is alone in it is dropped by the arranging step**, no longer by the Markdown parser. An image inserted in
  the rich text editor then renders as one from Markdown does, and a component can render a `<figure>` for both. It differs from TipTap's
  output, as tables do. The paragraph's own `attributes` or component do not apply to such an image.
- **The same holds for every other nesting.** A list item starts with a paragraph in the editor's schema, so one that starts with a heading,
  a quote or a table gets an empty one, which the arranging step leaves out again; pressing Enter in such an item threw otherwise. HTML that
  nests what the model cannot is taken apart (blocks in a paragraph, items without a list). The test runs every element in every other.
- **Marks next to `code` stay,** although the editor does not let an author add them: it opens, edits and saves a document that has them,
  and dropping the link around ``[`name`](/x)`` would lose content.
