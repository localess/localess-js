# `@localess/richtext`: guide for coding agents

The rich text layer of Localess: types for the JSON the Localess editor stores in a `richtext` field,
a renderer to HTML, and HTML and Markdown parsers that turn existing content into that JSON. No TipTap
at runtime, and no dependency beyond `@localess/model`; it runs in browsers, Node and edge runtimes.
This guide and the `docs/` folder next to it ship with the package, so they describe the installed
version. Prefer them to what you remember. Paths in this file, such as `docs/rendering.md`, are
relative to the folder that holds it: the installed package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Pick the entry point first

| You are | Import from |
|---|---|
| In an app of React, Vue, Nuxt, Svelte, Astro or Angular | that framework's `@localess/*` package, not this one: each has a `LocalessRichText` component and re-exports what you need |
| Rendering HTML elsewhere: an email, a feed, a server without a framework | `@localess/richtext` |
| Rendering a `markdown` field, or importing HTML or Markdown | `@localess/richtext/html-parser`, `@localess/richtext/markdown-parser` |
| Building a renderer for another framework | `@localess/richtext` (the walker helpers), `@localess/richtext/test-utils` (the fixtures) |

## Rules

- **Render with `renderRichTextToHtml(field)`**, never with HTML of your own built from the JSON. It
  takes the field value as fetched (`ContentRichText`) without a cast; `null` renders `''`.
- **Its output is safe to insert** (`innerHTML`, `set:html`, `{@html}`): text and attributes are
  escaped, and a link's `href` and an image's `src` pass an allowlist (`http:`, `https:`, `mailto:`, `tel:`, relative).
- **What a custom renderer returns is inserted as is.** Escape what you put in it: `escapeHtml`
  for text, `escapeAttr` for attribute values, `sanitizeUrl` for a URL of your own. Only a link's
  `href` and an image's `src` are checked: a heading's tag is `resolveHeadingTag(attrs)`, never `attrs.level`.
- **An image of the asset library has an `asset`, not a `src`.** Pass `assetLink: client.assetLink` to
  `renderRichTextToHtml`, or it renders as its `alt` text. The framework packages do it for you.
- **The model is closed:** an unknown type is skipped with a warning, unless a custom renderer handles it.
- **`parseHtmlToRichText` returns `{ doc, unsupported }`:** report `unsupported` to the user; a non-empty
  list means content was unwrapped or dropped. Use `unsupported: 'throw'` to stop instead.
- **The parsers are subsets,** not HTML5 or CommonMark: check the lists in `docs/parsing.md`.
- **Type a document you build with `LocalessRichTextDocument`**, which only allows known nodes and
  marks; `ContentRichText` accepts any shape.

## Docs

Open only the file the task needs.

| File | Read it to |
|---|---|
| `docs/rendering.md` | render to HTML; what each node becomes; links and escaping; a table of contents; custom renderers |
| `docs/model.md` | the node and mark types; type or build a document |
| `docs/parsing.md` | turn HTML or Markdown into a document; the supported subsets; the `unsupported` report |
| `docs/walkers.md` | build a renderer for another framework; the shared fixtures |
| `docs/api-reference.md` | look up every export |
