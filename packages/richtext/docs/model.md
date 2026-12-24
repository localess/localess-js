# The document model

A `richtext` field holds the JSON the Localess editor (TipTap) produces: a `doc` node whose `content` holds block nodes, down to `text`
nodes that carry marks. Parsed HTML and Markdown (`docs/parsing.md`) have the same shape.

```ts
import type { LocalessRichTextDocument } from '@localess/richtext';

const doc: LocalessRichTextDocument = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Shipping' }] },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Free over ' },
        { type: 'text', text: '50 EUR', marks: [{ type: 'bold' }] },
        { type: 'text', text: '. ' },
        {
          type: 'text',
          text: 'Details',
          marks: [{ type: 'link', attrs: { href: '/shipping', target: '_blank', rel: 'noopener noreferrer nofollow' } }],
        },
      ],
    },
    {
      type: 'orderedList',
      attrs: { start: 1 },
      content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'First' }] }] }],
    },
    { type: 'codeBlock', attrs: { language: 'ts' }, content: [{ type: 'text', text: 'const a = 1;' }] },
  ],
};
```

## Nodes and marks

| Node                       | Attributes                                                                                        | Content                         |
| -------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------- |
| `doc`                      |                                                                                                   | block nodes                     |
| `paragraph`                |                                                                                                   | text, `image`, `hardBreak`      |
| `heading`                  | `level: 1 \| 2 \| 3 \| 4 \| 5 \| 6` (required)                                                    | text, `image`, `hardBreak`      |
| `bulletList`               |                                                                                                   | `listItem`                      |
| `orderedList`              | `start?: number`                                                                                  | `listItem`                      |
| `listItem`                 |                                                                                                   | a `paragraph`, then blocks      |
| `codeBlock`                | `language?: string \| null`                                                                       | text, without marks             |
| `blockquote`               |                                                                                                   | blocks                          |
| `horizontalRule`           |                                                                                                   | none                            |
| `table`                    |                                                                                                   | `tableRow`                      |
| `tableRow`                 |                                                                                                   | `tableHeader`, `tableCell`      |
| `tableHeader`, `tableCell` | `align?`, `colspan?`, `rowspan?` (`LocalessRichTextTableCellAttrs`)                               | blocks, usually one `paragraph` |
| `text`                     | `text: string`, `marks?`                                                                          |                                 |
| `image`                    | `asset?: ContentAsset`, `src?: string`, `alt?`, `title?` (`LocalessRichTextImageAttrs`), `marks?` | none                            |
| `hardBreak`                | `marks?`                                                                                          | none                            |

| Mark                                            | Attributes                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------- |
| `bold`, `italic`, `strike`, `underline`, `code` |                                                                           |
| `link`                                          | `href: string`, `target?`, `rel?`, `class?` (`LocalessRichTextLinkAttrs`) |

The Localess editor stores every link with `target: '_blank'` and `rel: 'noopener noreferrer nofollow'`, and with the address its author
typed: a link never names a document. [rendering.md](rendering.md#links-inside-the-text) takes both off for links to your own pages.

`content` is optional on every node that has it. There are no mentions, colours or task lists.

## Images

An `image` shows an asset of the space (`asset: { kind: 'asset', uri }`, as an `asset` field holds it) or the file at `src`; an `asset` goes
before a `src`. The editor stores an `asset` for an image of the library and a `src` for one pasted from another site; the parsers only make
images with a `src`. Rendering one with an `asset` takes the `assetLink` option (`docs/rendering.md`).

## The types

| Type                             | What it is                                                                                                     |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `LocalessRichTextDocument`       | `{ type: 'doc'; content?: LocalessRichTextNode[] }`                                                            |
| `LocalessRichTextNode`           | the union of the nodes above, each with its own attributes                                                     |
| `LocalessRichTextMark`           | the union of the marks above                                                                                   |
| `LocalessRichTextLinkAttrs`      | a `link` mark's attributes                                                                                     |
| `LocalessRichTextImageAttrs`     | an `image` node's attributes                                                                                   |
| `LocalessRichTextTableCellAttrs` | a `tableHeader` or `tableCell` node's attributes                                                               |
| `LocalessRichTextElement`        | every node and mark type name, and `'doc'`                                                                     |
| `LocalessRichTextInput`          | what the renderer takes: a document, a node, a node array, `ContentRichText`, `null` or `undefined`            |
| `ContentRichText`                | the field's type in fetched content, from `@localess/model` (re-exported here); loose: any `type`, any `attrs` |
| `LocalessRichTextNodeWithKey`    | a node with the `_key` that `normalizeInput(…, { withKeys: true })` adds (`docs/walkers.md`)                   |

## Which type to use

- **Content you fetched** is typed `ContentRichText` (in generated types too). Pass it to the renderer as is; it accepts it without a cast.
- **A document you build or edit in code** (a migration, a test, a default value): type it `LocalessRichTextDocument`, so a wrong node, a
  missing `heading.level` or a misspelt mark is a compile error. For a document you store in a field, put an `image` inside a `paragraph` or
  a `heading`, start every `listItem` with a `paragraph`, and give a `blockquote` and a table cell a block, if only an empty `paragraph`:
  the editor has them no other way, and throws on some edits of a document that breaks these rules.
- **Reading fetched JSON with the strict types:** check `type` before you use a node's attributes. The API sends what the editor stored, but
  `ContentRichText` does not promise it, so a cast to `LocalessRichTextDocument` is an assertion, not a check.
