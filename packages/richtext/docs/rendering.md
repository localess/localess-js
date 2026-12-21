# Rendering to HTML

```bash
npm install @localess/richtext
```

Node.js 24 or later on the server; any browser or edge runtime. In a framework app, use the framework package's `LocalessRichText` instead:
it calls this renderer for you.

## `renderRichTextToHtml(input, options?)`

```ts
import { renderRichTextToHtml } from '@localess/richtext';

const html = renderRichTextToHtml(content.data.body);
```

`input` is a `LocalessRichTextInput`: a whole document (`{ type: 'doc', content }`), one node, an array of nodes, or a field value as
fetched (`ContentRichText`, from `@localess/model`), with no cast. `null`, `undefined`, and a value that is none of those render `''`, so an
empty field needs no check. It never throws: inside a document, an entry that is not a node (`null`, a string) is skipped, a `content` that
is not an array renders as empty, and so does a `text` node without `text`.

The output is the HTML TipTap's `generateHTML` produces for the Localess editor's extensions, byte for byte (a test checks it), except for
the `href` check below.

## What each node becomes

| Node                        | HTML                                                                       |
| --------------------------- | -------------------------------------------------------------------------- |
| `doc`                       | its content, no element                                                    |
| `paragraph`                 | `<p>`                                                                      |
| `heading`                   | `<h1>` to `<h6>` from `attrs.level`; any other level `<h1>`                |
| `bulletList`, `orderedList` | `<ul>`, `<ol>`; `start` only when set and not `1`                          |
| `listItem`                  | `<li>`                                                                     |
| `codeBlock`                 | `<pre><code>`, with `class="language-x"` on `<code>` from `attrs.language` |
| `blockquote`                | `<blockquote>`                                                             |
| `horizontalRule`            | `<hr>`, with no closing tag                                                |
| `text`                      | its text, escaped                                                          |

| Mark        | HTML                                                                             |
| ----------- | -------------------------------------------------------------------------------- |
| `bold`      | `<strong>`                                                                       |
| `italic`    | `<em>`                                                                           |
| `strike`    | `<s>`                                                                            |
| `underline` | `<u>`                                                                            |
| `code`      | `<code>`                                                                         |
| `link`      | `<a>` with `target`, `rel`, `href`, `class` in that order; empty values left out |

Adjacent text nodes that share marks share one element, as in the editor: `<strong>a<em>b</em></strong>`, and one `<a>` for a link that
spans differently formatted text.

**An unknown type** (a node or mark the editor adds later) is skipped, with a `console.warn` once per type per call, silent when
`process.env.NODE_ENV === 'production'`. An unknown mark's text is kept. A custom renderer for the type renders it instead.

## Escaping and links

- **Text** is escaped `&`, `<`, `>`; **attribute values** `&`, `"`, `<`, `>`. So the output is safe to insert as HTML.
- **A link's `href`** passes `sanitizeUrl`: `http:`, `https:`, `mailto:`, `tel:` and URLs with no scheme (`/about`, `#top`, `?q=1`,
  `//cdn.example.com`) are kept; any other scheme (`javascript:`, `data:`, `vbscript:`) becomes `""`. It first strips what browsers ignore
  in a URL (control characters and spaces at the ends, tabs and newlines anywhere), so `java\tscript:` is caught too. This is the one
  difference from TipTap's output.

## Custom renderers

`options.renderers` maps a node or mark type to a function that returns the HTML for it:

```ts
import { escapeAttr, renderRichTextToHtml, type LocalessRichTextRenderers } from '@localess/richtext';

const renderers: LocalessRichTextRenderers<string> = {
  heading: ({ attrs, children }) => `<h${attrs?.level ?? 1} class="title">${children}</h${attrs?.level ?? 1}>`,
  link: ({ attrs, children }) => `<a class="app-link" href="${escapeAttr(attrs?.href ?? '')}">${children}</a>`,
};

const html = renderRichTextToHtml(content.data.body, { renderers });
```

A renderer gets `LocalessRichTextRendererProps<string>`:

| Prop                |                                                                    |
| ------------------- | ------------------------------------------------------------------ |
| `type`              | the node or mark type                                              |
| `attrs`             | its attributes; a `link`'s `href` has already passed `sanitizeUrl` |
| `text`, `marks`     | for a `text` node                                                  |
| `content`           | the child nodes, as JSON                                           |
| `children`          | the children, already rendered to HTML                             |
| `context.renderers` | your map without the current type                                  |

- **Escape what you insert.** The string you return goes into the output unchanged: `escapeHtml` for text, `escapeAttr` for attribute
  values, `sanitizeUrl` for a URL that is not `attrs.href`.
- **Rendering your own node again:** call `renderRichTextToHtml(content, { renderers: context.renderers })`. The map has your renderer
  removed, so it does not call itself forever. A mark renderer gets the map unchanged.
- **A `text` renderer** gets the escaped text as `children`, and text nodes are no longer grouped by their marks in that call.
- **A key for a type the model does not have** renders that type: the way to support a node the editor adds before this package does.
