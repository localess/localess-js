# Parsing HTML and Markdown

Two parsers turn HTML or Markdown into a `LocalessRichTextDocument`, to render it (a `markdown` field) or to store it in a `richtext` field.
Each has its own entry point, so you load only the one you use:

```ts
import { parseHtmlToRichText } from '@localess/richtext/html-parser';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

const { doc, unsupported } = parseHtmlToRichText('<h2>Title</h2><p>Some <strong>bold</strong> text.</p>');
const { doc: fromMarkdown } = parseMarkdownToRichText('## Title\n\nSome **bold** text.');
```

Both take a string, `null` or `undefined`; nothing to parse (`null`, `undefined`, an empty string, for Markdown whitespace too) gives an
empty document, `{ type: 'doc', content: [] }`. `parseHtmlToRichText` also takes `options` (`RichTextParseOptions`) and returns a
`RichTextParseResult`, `{ doc, unsupported }`; `parseMarkdownToRichText` has no options and returns `{ doc }`. Neither throws, except under
`unsupported: 'throw'`.

The same document serves both uses, because it has the shape the editor stores: an image is inside a paragraph or a heading, a list item
starts with a paragraph, and a quote and a table cell hold a block, if only an empty paragraph. A renderer does not show the empty paragraph
a list item starts with when another block follows (`docs/rendering.md`).

## HTML that did not fit: `unsupported`

What the model has no place for (`docs/model.md`), such as a `<video>` or a `<figure>`, is handled by `options.unsupported` (a
`RichTextUnsupportedPolicy`) and listed in the result:

| `unsupported`        | What happens                                           | Reported as   |
| -------------------- | ------------------------------------------------------ | ------------- |
| `'unwrap'` (default) | the element goes, its text stays                       | `'unwrapped'` |
| `'skip'`             | the element and everything in it go                    | `'skipped'`   |
| `'throw'`            | `RichTextParseError` is thrown; its `element` names it |               |

```ts
const { doc, unsupported } = parseHtmlToRichText(legacyHtml);
// unsupported: [
//   { element: 'figure', action: 'unwrapped', count: 12 },
//   { element: 'figcaption', action: 'unwrapped', count: 9 },
// ]
```

Each entry (`RichTextUnsupportedReport`) is `{ element, action, count }`, one per element name, in the order first met: the elements inside
an unwrapped one are listed too. **Show it to the user, or stop, before you write the document anywhere:** a non-empty list means the
document differs from the source. A `console.warn` also names each element once per parse, silent when `NODE_ENV === 'production'`.

## HTML: what is supported

| HTML                                                                | Becomes                                                                    |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `p`, `h1` to `h6`, `blockquote`, `hr`                               | the matching node                                                          |
| `ul`, `ol` (`start`), `li`                                          | lists                                                                      |
| `pre` with `code`                                                   | `codeBlock`; `class="language-x"` gives `attrs.language`                   |
| `strong`/`b`, `em`/`i`, `s`/`strike`/`del`, `u`, `code`             | marks                                                                      |
| `a`                                                                 | a `link` mark: `href` (checked by `sanitizeUrl`), `target`, `rel`, `class` |
| `div`, `span`, `section`, `article`, `main`, `html`, `body`, `font` | nothing: their children are kept                                           |
| `img`                                                               | `image`: `src` (checked by `sanitizeUrl`), `alt`, `title`                  |
| `table`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td`                | a table: `align` or `text-align`, `colspan`, `rowspan`                     |
| `br`                                                                | `hardBreak`; in `pre`, a space                                             |
| `script`, `style`, `title`, `meta`, `link`, `noscript`              | dropped with their content, whatever the policy                            |
| anything else (`figure`, `video`, `caption`, …)                     | `unsupported`                                                              |

Text where blocks belong (the top level, a list item, a blockquote) is wrapped in a paragraph, one per run of adjacent text:
`hello <b>world</b>` gives one paragraph. A block-level wrapper (`div`, `section`, a table cell, …) ends its paragraph, so
`<div>a</div><div>b</div>` gives two. Whitespace between blocks, and at the ends of such a paragraph, is dropped. A block ends an open
`<p>`; in a heading, blocks become lines of it, and in a code block they keep only their text (an `<hr>` is dropped in both). The end tags
of `p`, `li`, `tr`, `td` and `th` may be left out. In a list, what is not in an `<li>` gets one, but for a nested list, which goes in the
item before it; an `<li>` without a list gets one. A link in a link ends it. A caption goes before its table, column widths (`colgroup`,
`col`) are dropped, and so are a table without cells and an empty list.

It is a subset parser, not an HTML5 one: beyond the rules above, it recovers from nothing a browser would, and it never throws. In exchange
it behaves the same in browsers, Node and edge runtimes, with no `DOMParser` and no dependency. For HTML from a messy source, clean it with
a real parser first.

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

What is not supported stays as literal text, link titles aside, so there is nothing to report. `<u>` and `&lt;` are what the Localess
Markdown editor writes for an underline and for a `<`. It does not claim CommonMark compliance.

## Links and images

Both parsers pass every link `href` and image `src` through `sanitizeUrl`, the allowlist the renderer applies (`docs/rendering.md`):
`javascript:` and `data:` become `""`, with obfuscated forms (tabs, newlines, encoded control characters in the scheme) caught too.
Untrusted HTML is safe to parse.

## Round trip

`parseHtmlToRichText` is the inverse of `renderRichTextToHtml`: every fixture of the shared corpus renders, parses and renders again to the
same HTML (a test checks it). HTML the renderer did not produce comes back as the closest document the model allows.
