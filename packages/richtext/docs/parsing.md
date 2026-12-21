# Parsing HTML and Markdown

Two parsers turn existing content into a `LocalessRichTextDocument`, to import it into a `richtext` field. Each has its own entry point, so
you load only the one you use:

```ts
import { parseHtmlToRichText } from '@localess/richtext/html-parser';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

const { doc, unsupported } = parseHtmlToRichText('<h2>Title</h2><p>Some <strong>bold</strong> text.</p>');
const fromMarkdown = parseMarkdownToRichText('## Title\n\nSome **bold** text.');
```

Both take `(source: string | null | undefined, options?: RichTextParseOptions)` and return a `RichTextParseResult`, `{ doc, unsupported }`.
`null`, `undefined` and an empty string (for Markdown, whitespace too) give an empty document, `{ type: 'doc', content: [] }`. They throw
only under `unsupported: 'throw'`.

## What did not fit: `unsupported`

The model holds only what the Localess editor produces (`docs/model.md`), so a `<table>`, an `<img>` or a Markdown pipe table has nowhere to
go. The parser handles it by `options.unsupported` (a `RichTextUnsupportedPolicy`) and lists it in the result:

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

| HTML                                                                | Becomes                                                                    |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `p`, `h1` to `h6`, `blockquote`, `hr`                               | the matching node                                                          |
| `ul`, `ol` (`start`), `li`                                          | lists                                                                      |
| `pre` with `code`                                                   | `codeBlock`; `class="language-x"` gives `attrs.language`                   |
| `strong`/`b`, `em`/`i`, `s`/`strike`/`del`, `u`, `code`             | marks                                                                      |
| `a`                                                                 | a `link` mark: `href` (checked by `sanitizeUrl`), `target`, `rel`, `class` |
| `div`, `span`, `section`, `article`, `main`, `html`, `body`, `font` | nothing: their children are kept                                           |
| `br`                                                                | a space: the model has no line break                                       |
| `script`, `style`, `title`, `meta`, `link`, `noscript`              | dropped with their content, whatever the policy                            |
| anything else (`table`, `img`, `figure`, …)                         | `unsupported`                                                              |

Text where blocks belong (the top level, a list item, a blockquote) is wrapped in a paragraph, one per run of adjacent text:
`hello <b>world</b>` gives one paragraph. A block-level wrapper (`div`, `section`, a table cell, …) ends its paragraph, so
`<div>a</div><div>b</div>` gives two, and so do a table's cells. Whitespace between blocks, and at the ends of such a paragraph, is dropped.
An `<hr>` closes an open `<p>`, and is dropped inside a heading or a code block.

It is a subset parser, not an HTML5 one: it recovers from nothing a browser would, beyond never throwing. In exchange it behaves the same in
browsers, Node and edge runtimes, with no `DOMParser` and no dependency. For HTML from a messy source, clean it with a real parser first.

## Markdown: what is supported

| Supported                                                                | Not supported                                            |
| ------------------------------------------------------------------------ | -------------------------------------------------------- |
| ATX (`# x`) and setext headings                                          | tables (`unsupported`)                                   |
| paragraphs, soft-wrapped lines joined                                    | images: `![alt](src)` kept as literal text, not reported |
| bullet and ordered lists, nested, with `start`                           | raw HTML: kept as literal text                           |
| fenced and indented code blocks (info string as `language`)              | footnotes                                                |
| blockquotes, nested, with lazy continuation                              | reference links, autolinks                               |
| thematic breaks: `---`, `***`, `___`                                     | link titles: dropped                                     |
| `**bold**`/`__bold__`, `*italic*`/`_italic_`, `~~strike~~`, `` `code` `` | underline: Markdown has none                             |
| `[text](href)`, `<...>` destinations                                     |                                                          |
| backslash escapes                                                        |                                                          |

It does not claim CommonMark compliance: most of the specification maps to nodes the model lacks.

## Links

Both parsers pass every link `href` through `sanitizeUrl`, the allowlist the renderer applies (`docs/rendering.md`): `javascript:` and
`data:` become `""`, with obfuscated forms (tabs, newlines, encoded control characters in the scheme) caught too. Untrusted HTML is safe to
parse.

## Round trip

`parseHtmlToRichText` is the inverse of `renderRichTextToHtml`: every fixture of the shared corpus renders, parses and renders again to the
same HTML (a test checks it). HTML the renderer did not produce comes back as the closest document the model allows.
