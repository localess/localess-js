<br/>
<br/>
<img src="https://raw.githubusercontent.com/localess/localess/main/docs/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# @localess/richtext

The framework-neutral rich text layer for [Localess](https://localess.app): a precise node/mark model for the JSON the Localess editor
editor produces, an HTML renderer, and HTML/Markdown parsers that turn existing content back into that model.

Every framework package (`@localess/react`, `@localess/angular`, `@localess/vue`, `@localess/svelte`, `@localess/astro`) renders rich text
through this package and ships its own `<LocalessRichText>` component on top of it. Use `@localess/richtext` directly when you need HTML on
the server, are integrating a framework we don't ship, render a `markdown` field, or are importing content from elsewhere.

**No TipTap at runtime.** The editor's JSON format is modelled here as plain types; TipTap appears only as a `devDependency`, used by a
parity test that proves this renderer agrees with the editor. Your bundle never sees it.

**Zero external dependencies** — `@localess/model` is the only entry in `dependencies`. See
[ADR 007](https://github.com/localess/localess-js/blob/main/docs/decisions/007-shared-richtext-package.md).

## Requirements

- Node.js >= 24.0.0

Upgrading from 4.x? Follow the [upgrade guide](https://github.com/localess/localess-js/blob/main/UPGRADING.md).

## Installation

```bash
# npm
npm install @localess/richtext

# yarn
yarn add @localess/richtext

# pnpm
pnpm add @localess/richtext
```

---

## Rendering to HTML

```ts
import { renderRichTextToHtml } from '@localess/richtext';

const html = renderRichTextToHtml(content.data?.content);
```

`renderRichTextToHtml(input, options?)` accepts a whole document, a single node, an array of nodes, or the loose `ContentRichText` from
`@localess/model` — and returns `''` for `null`/`undefined`, so you don't need to guard an empty field.

**Supported:** headings (h1–h6), paragraphs, bold, italic, strikethrough, underline, code, code blocks, blockquotes, horizontal rules,
ordered and unordered lists, links, images, tables and line breaks. An image of the asset library needs its address: pass
`assetLink: client.assetLink`. A link whose `href` is empty or not on the protocol allowlist (`javascript:`, `data:`) renders as its text,
and such an image as its `alt`. Unknown node types are skipped rather than throwing.

### Adding a class or attribute

Pass `attributes` to add to the default elements without replacing them:

```ts
const html = renderRichTextToHtml(content.data?.content, {
  attributes: { link: { class: 'link' }, heading: ({ text }) => ({ id: text }), h1: { class: 'title' } },
});
```

### Overriding a node type

Pass `renderers` to replace how one type is rendered — node types and mark types alike. A renderer receives the node's own `attrs`, `text`
and `marks` plus its already-rendered `children`, so you only describe the wrapper. It applies at every depth. A custom `link` renderer
receives an already-checked, non-empty `href`; the returned string is trusted HTML, so escape what you interpolate (`escapeAttr` /
`escapeHtml`):

```ts
import { escapeAttr, renderRichTextToHtml, resolveHeadingTag } from '@localess/richtext';

const html = renderRichTextToHtml(content.data?.content, {
  renderers: {
    heading: ({ attrs, children }) => {
      const tag = resolveHeadingTag(attrs); // 'h1' to 'h6', whatever the content holds
      return `<${tag} class="font-bold">${children}</${tag}>`;
    },
    link: ({ attrs, children }) => `<a href="${escapeAttr(attrs?.href ?? '')}" rel="noopener">${children}</a>`,
  },
});
```

---

## The document model

`LocalessRichTextDocument` is the shape the Localess editor stores. Typing a field with it — rather than `@localess/model`'s deliberately
loose `ContentRichText` — gives you real autocomplete over nodes and marks. From the
[schema playground](https://github.com/localess/localess-js/tree/main/playgrounds/schema):

```ts
import type { LocalessRichTextDocument } from '@localess/richtext';

const doc: LocalessRichTextDocument = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'H1' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'paragraph' }] },
    { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'bold' }], text: 'Bold' }] },
    {
      type: 'orderedList',
      attrs: { start: 1 },
      content: [
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'First' }] }] },
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Second' }] }] },
      ],
    },
    { type: 'codeBlock', content: [{ type: 'text', text: 'This is Code Block' }] },
  ],
};
```

| Type                              | Purpose                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------ |
| `LocalessRichTextDocument`        | A whole document — `{ type: 'doc'; content: [...] }`                                             |
| `LocalessRichTextNode`            | The node union: heading, paragraph, text, lists, code block, table, image, …                     |
| `LocalessRichTextMark`            | The mark union: bold, italic, strike, underline, code, link                                      |
| `LocalessRichTextInput`           | What the renderer accepts — document, node, node array, `ContentRichText`, `null` or `undefined` |
| `LocalessRichTextRenderers<TOut>` | The `renderers` override map, generic over the output type                                       |

`@localess/react` and `@localess/vue` take components (`components`) instead of functions, with the flat props of
`LocalessRichTextComponentProps`.

---

## Markdown and HTML

Two parsers convert into the model, each behind its own subpath so you only pay for the one you use:

```ts
import { renderRichTextToHtml } from '@localess/richtext';
import { parseHtmlToRichText } from '@localess/richtext/html-parser';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

// Render a markdown field
const html = renderRichTextToHtml(parseMarkdownToRichText(content.data?.body ?? '').doc);

// Import existing content into a rich text field
const { doc } = parseHtmlToRichText('<h1>Title</h1><p>Body</p>');
const { doc: fromMarkdown } = parseMarkdownToRichText('# Title\n\nBody');
```

Both convert tables, images and line breaks, and the document can be rendered or stored in a rich text field. Markdown with no place in the
model stays as literal text. An HTML element with nowhere to go, like a `<figure>`, is **reported** rather than silently lost:

```ts
const { doc, unsupported } = parseHtmlToRichText(legacyHtml);
// unsupported → [{ element: 'figure', action: 'unwrapped', count: 347 }]
```

The `unsupported` option chooses the handling: `'unwrap'` keeps the inner text and drops the wrapper (the default), `'skip'` drops the
element and its contents, and `'throw'` raises `RichTextParseError` naming the element. Getting a counted report back rather than only a
console warning is what lets a migration surface "347 figures were unwrapped" and decide whether to proceed _before_ committing a write.

`@localess/richtext/test-utils` exports `richTextFixtures`, the same fixture set this package tests against, for asserting your own
renderers.

---

## Documentation

| File                                        | Covers                                                                                       |
| ------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [rendering.md](./docs/rendering.md)         | `renderRichTextToHtml`, what each node becomes, link checking and escaping, custom renderers |
| [model.md](./docs/model.md)                 | The node and mark types, and which type to use for fetched or built content                  |
| [parsing.md](./docs/parsing.md)             | The HTML and Markdown parsers, their supported subsets, the `unsupported` report             |
| [walkers.md](./docs/walkers.md)             | Building a renderer for another framework, the shared fixtures                               |
| [api-reference.md](./docs/api-reference.md) | Every export of every entry point                                                            |

Guide on the Localess website: [Rich Text field](https://localess.app/docs/schemas/rich-text).

## AI coding agents

This package ships its documentation for AI coding agents: [`AGENTS.md`](./AGENTS.md) (rules and an index) and [`docs/`](./docs) (one file
per topic). They describe the version you installed. Agents do not search `node_modules` on their own, so in your app's folder run:

```bash
npx @localess/cli agents-md
```

It copies the rules and the doc index of each installed `@localess/*` package into your project's `AGENTS.md`, and makes `CLAUDE.md` import
it for Claude Code. Run it again after upgrading, or check it in CI with `--check`. It replaces the `SKILL.md` of 4.x, which is no longer
shipped: remove an `@node_modules/@localess/richtext/SKILL.md` line from your agent instructions.

## Related

- [`@localess/model`](../model) — where `ContentRichText` and the content types live
- Framework components: [react](../react), [angular](../angular), [vue](../vue), [svelte](../svelte), [astro](../astro)

## License

[MIT](./LICENSE) © [Lessify](https://github.com/Lessify)
