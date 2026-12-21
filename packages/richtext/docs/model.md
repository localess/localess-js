# The document model

A `richtext` field holds the JSON the Localess editor (TipTap) produces: a `doc` node whose `content` holds block nodes, down to `text`
nodes that carry marks. The types here describe exactly what the editor can produce, no more.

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
        { type: 'text', text: 'Details', marks: [{ type: 'link', attrs: { href: '/shipping', target: '_self' } }] },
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

| Node             | Attributes                                     | Content                       |
| ---------------- | ---------------------------------------------- | ----------------------------- |
| `doc`            |                                                | block nodes                   |
| `paragraph`      |                                                | text                          |
| `heading`        | `level: 1 \| 2 \| 3 \| 4 \| 5 \| 6` (required) | text                          |
| `bulletList`     |                                                | `listItem`                    |
| `orderedList`    | `start?: number`                               | `listItem`                    |
| `listItem`       |                                                | blocks, usually a `paragraph` |
| `codeBlock`      | `language?: string \| null`                    | text, without marks           |
| `blockquote`     |                                                | blocks                        |
| `horizontalRule` |                                                | none                          |
| `text`           | `text: string`, `marks?`                       |                               |

| Mark                                            | Attributes                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------- |
| `bold`, `italic`, `strike`, `underline`, `code` |                                                                           |
| `link`                                          | `href: string`, `target?`, `rel?`, `class?` (`LocalessRichTextLinkAttrs`) |

There are no images, tables, line breaks, mentions or colours: the editor cannot produce them. `content` is optional on every node that has
it.

## The types

| Type                          | What it is                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `LocalessRichTextDocument`    | `{ type: 'doc'; content?: LocalessRichTextNode[] }`                                                            |
| `LocalessRichTextNode`        | the union of the nodes above, each with its own attributes                                                     |
| `LocalessRichTextMark`        | the union of the marks above                                                                                   |
| `LocalessRichTextLinkAttrs`   | a `link` mark's attributes                                                                                     |
| `LocalessRichTextElement`     | every node and mark type name, and `'doc'`                                                                     |
| `LocalessRichTextInput`       | what the renderer takes: a document, a node, a node array, `ContentRichText`, `null` or `undefined`            |
| `ContentRichText`             | the field's type in fetched content, from `@localess/model` (re-exported here); loose: any `type`, any `attrs` |
| `LocalessRichTextNodeWithKey` | a node with the `_key` that `normalizeInput(…, { withKeys: true })` adds (`docs/walkers.md`)                   |

## Which type to use

- **Content you fetched** is typed `ContentRichText` (in generated types too). Pass it to the renderer as is; it accepts it without a cast.
- **A document you build or edit in code** (a migration, a test, a default value): type it `LocalessRichTextDocument`, so a wrong node, a
  missing `heading.level` or a misspelt mark is a compile error.
- **Reading fetched JSON with the strict types:** check `type` before you use a node's attributes. The API sends what the editor stored, but
  `ContentRichText` does not promise it, so a cast to `LocalessRichTextDocument` is an assertion, not a check.
