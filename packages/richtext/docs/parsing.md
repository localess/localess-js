# Parsing HTML and Markdown

Two parsers turn HTML or Markdown into a `LocalessRichTextDocument`, to render it (a `markdown` field) or to store it in a `richtext` field.
Each has its own entry point, so you load only the one you use:

```ts
import { parseHtmlToRichText } from '@localess/richtext/html-parser';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

const { doc, unsupported } = parseHtmlToRichText('<h2>Title</h2><p>Some <strong>bold</strong> text.</p>');
const fromMarkdown = parseMarkdownToRichText('## Title\n\nSome **bold** text.');
```

Both take `(source: string | null | undefined, options?: RichTextParseOptions)` and return a `RichTextParseResult`, `{ doc, unsupported }`.
`null`, `undefined` and an empty string (for Markdown, whitespace too) give an empty document, `{ type: 'doc', content: [] }`. They throw
only under `unsupported: 'throw'`.

## What the document is for: `target`

The editor of a `richtext` field has no tables, images or line breaks, and **opens a document that holds one as empty**; saving it then
loses the content. So say what the document is for with `options.target` (a `RichTextParseTarget`):

| `target`    | For                                       | Tables                | Images                                      | Line breaks | Default of                |
| ----------- | ----------------------------------------- | --------------------- | ------------------------------------------- | ----------- | ------------------------- |
| `'display'` | rendering the document                    | converted             | converted                                   | converted   | `parseMarkdownToRichText` |
| `'field'`   | storing the document in a rich text field | `unsupported` (below) | HTML: `unsupported`; Markdown: literal text | a space     | `parseHtmlToRichText`     |

```ts
const shown = parseMarkdownToRichText(content.data.body).doc; // render it
const { doc, unsupported } = parseMarkdownToRichText(readme, { target: 'field' }); // store it
const page = parseHtmlToRichText(html, { target: 'display' }).doc; // render it
```

## What did not fit: `unsupported`

What the model has no place for (`docs/model.md`), such as a `<video>`, or a `<table>` in a document for a field, is handled by
`options.unsupported` (a `RichTextUnsupportedPolicy`) and listed in the result:

| `unsupported`        | What happens                                           | Reported as   |
| -------------------- | ------------------------------------------------------ | ------------- |
| `'unwrap'` (default) | the element goes, its text stays                       | `'unwrapped'` |
| `'skip'`             | the element and everything in it go                    | `'skipped'`   |
| `'throw'`            | `RichTextParseError` is thrown; its `element` names it |               |

```ts
const { doc, unsupported } = parseHtmlToRichText(legacyHtml);
// unsupported: [
//   { element: 'table', action: 'unwrapped', count: 12 },
//   { element: 'tr', action: 'unwrapped', count: 48 },
//   { element: 'td', action: 'unwrapped', count: 144 },
// ]
```

Each entry (`RichTextUnsupportedReport`) is `{ element, action, count }`, one per element name, in the order first met: a table's rows and
cells are listed too. **Show it to the user, or stop, before you write the document anywhere:** a non-empty list means the document differs
from the source. A `console.warn` also names each element once per parse, silent when `NODE_ENV === 'production'`.

## HTML: what is supported

| HTML                                                                | Becomes                                                                             |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `p`, `h1` to `h6`, `blockquote`, `hr`                               | the matching node                                                                   |
| `ul`, `ol` (`start`), `li`                                          | lists                                                                               |
| `pre` with `code`                                                   | `codeBlock`; `class="language-x"` gives `attrs.language`                            |
| `strong`/`b`, `em`/`i`, `s`/`strike`/`del`, `u`, `code`             | marks                                                                               |
| `a`                                                                 | a `link` mark: `href` (checked by `sanitizeUrl`), `target`, `rel`, `class`          |
| `div`, `span`, `section`, `article`, `main`, `html`, `body`, `font` | nothing: their children are kept                                                    |
| `img`                                                               | with `target: 'display'`, `image`: `src` (checked by `sanitizeUrl`), `alt`, `title` |
| `table`, `tr`, `th`, `td`                                           | with `target: 'display'`, a table: `align` or `text-align`, `colspan`, `rowspan`    |
| `br`                                                                | with `target: 'display'`, `hardBreak`; otherwise, and in `pre`, a space             |
| `script`, `style`, `title`, `meta`, `link`, `noscript`              | dropped with their content, whatever the policy                                     |
| anything else (`figure`, `video`, `caption`, …)                     | `unsupported`                                                                       |

Text where blocks belong (the top level, a list item, a blockquote) is wrapped in a paragraph, one per run of adjacent text:
`hello <b>world</b>` gives one paragraph. A block-level wrapper (`div`, `section`, a table cell, …) ends its paragraph, so
`<div>a</div><div>b</div>` gives two, and so do a table's cells. Whitespace between blocks, and at the ends of such a paragraph, is dropped.
An `<hr>` or a converted `<table>` closes an open `<p>`; inside a heading or a code block, an `<hr>` is dropped and a table keeps only its
text. A converted image outside a paragraph, with no text next to it, is a block of its own. A caption goes before its table.

It is a subset parser, not an HTML5 one: it recovers from nothing a browser would, beyond never throwing. In exchange it behaves the same in
browsers, Node and edge runtimes, with no `DOMParser` and no dependency. For HTML from a messy source, clean it with a real parser first.

## Markdown: what is supported

| Supported                                                                                    | Not supported                                              |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| ATX (`# x`) and setext headings                                                              | raw HTML other than `<u>` and `<br>`: kept as literal text |
| paragraphs, soft-wrapped lines joined                                                        | task lists: `[ ]` kept as literal text                     |
| line breaks: two trailing spaces, a trailing `\`, `<br>`                                     | reference links, autolinks                                 |
| bullet and ordered lists, nested, with `start`                                               | link titles: dropped                                       |
| fenced and indented code blocks (info string as `language`)                                  | footnotes                                                  |
| blockquotes, nested, with lazy continuation                                                  |                                                            |
| thematic breaks: `---`, `***`, `___`                                                         |                                                            |
| pipe tables, with alignment, as on GitHub                                                    |                                                            |
| `**bold**`/`__bold__`, `*italic*`/`_italic_`, `~~strike~~`, `` `code` ``, `<u>underline</u>` |                                                            |
| `[text](href)`, `![alt](src "title")`, `</a b>` destinations                                 |                                                            |
| `\` escapes of ASCII punctuation, references (`&lt;`, `&#42;`)                               |                                                            |

`<u>` and `&lt;` are what the Localess Markdown editor writes for an underline and for a `<`. An image that is alone in its paragraph
becomes a block of its own, with no paragraph around it, so a component for it can render a `<figure>`. It does not claim CommonMark
compliance.

## Links and images

Both parsers pass every link `href` and image `src` through `sanitizeUrl`, the allowlist the renderer applies (`docs/rendering.md`):
`javascript:` and `data:` become `""`, with obfuscated forms (tabs, newlines, encoded control characters in the scheme) caught too.
Untrusted HTML is safe to parse.

## Round trip

`parseHtmlToRichText` is the inverse of `renderRichTextToHtml`: every fixture of the shared corpus renders, parses and renders again to the
same HTML (a test checks it), with `target: 'display'` where it has an image, a table or a line break. HTML the renderer did not produce
comes back as the closest document the model allows.
