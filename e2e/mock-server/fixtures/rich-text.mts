import type { ContentRichText } from '@localess/model';

import { IDS } from './ids.mts';

type Marks = ContentRichText['marks'];

function text(value: string, marks?: Marks): ContentRichText {
  return marks ? { type: 'text', text: value, marks } : { type: 'text', text: value };
}

function paragraph(...content: ContentRichText[]): ContentRichText {
  return content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' };
}

function item(...content: ContentRichText[]): ContentRichText {
  return { type: 'listItem', content };
}

function link(href: string): Marks {
  return [{ type: 'link', attrs: { href, target: '_blank', rel: 'noopener noreferrer nofollow', class: null } }];
}

const lineBreak: ContentRichText = { type: 'hardBreak' };

/** An image picked from the asset library, as the Localess editor stores it. */
function assetImage(uri: string, alt: string, marks?: Marks): ContentRichText {
  return { type: 'image', attrs: { asset: { kind: 'asset', uri }, alt }, ...(marks ? { marks } : {}) };
}

/** A row of three cells, the second aligned to the right and the third centered. */
function row(type: 'tableHeader' | 'tableCell', ...cells: ContentRichText[]): ContentRichText {
  const aligns = [{}, { align: 'right' }, { align: 'center' }];
  return {
    type: 'tableRow',
    content: cells.map((cell, index) => ({ type, attrs: { colspan: 1, rowspan: 1, ...aligns[index] }, content: [cell] })),
  };
}

/** The address of `redAsset` on the mock, as an author copies it from Localess. */
const pixel = `http://127.0.0.1:4400/api/cdn/v1/spaces/e2e-space/assets/${IDS.redAsset}`;

/**
 * Every node and mark of the rich text model, as in the Localess demo space's Home page, with nesting, text to escape and links to
 * another site, to a host the playgrounds trust, to a page of the site, and to `javascript:`, which renders as its text. Its images show
 * an asset of the space, but for one with an address, as pasted from another site.
 */
export const richText: ContentRichText = {
  type: 'doc',
  content: [
    ...[1, 2, 3, 4, 5, 6].map(level => ({ type: 'heading', attrs: { level }, content: [text(`H${level}`)] })),
    paragraph(text('paragraph')),
    paragraph(text('Bold', [{ type: 'bold' }])),
    paragraph(text('Italic', [{ type: 'italic' }])),
    paragraph(text('Strike', [{ type: 'strike' }])),
    paragraph(text('Underline', [{ type: 'underline' }])),
    paragraph(text('Code is Here', [{ type: 'code' }])),
    paragraph(
      text('Mixed: '),
      text('bold and ', [{ type: 'bold' }]),
      text('italic', [{ type: 'bold' }, { type: 'italic' }]),
      text(' text')
    ),
    paragraph(text('Escaped: <b>1 < 2 & 3</b>')),
    paragraph(text('Link', link('https://example.com/rich-text'))),
    paragraph(text('Trusted link', link('https://localess.app/rich-text'))),
    paragraph(text('Internal link', [{ type: 'link', attrs: { href: '/en/targets/alpha', target: null, rel: null, class: null } }])),
    paragraph(text('Unsafe link', link('javascript:window.e2eInjected=true'))),
    paragraph(),
    paragraph(text('Ordered List')),
    { type: 'orderedList', attrs: { start: 1 }, content: [item(paragraph(text('First'))), item(paragraph(text('Second')))] },
    { type: 'orderedList', attrs: { start: 3 }, content: [item(paragraph(text('Third')))] },
    paragraph(text('Bullet List')),
    {
      type: 'bulletList',
      content: [
        item(paragraph(text('First')), { type: 'bulletList', content: [item(paragraph(text('Nested')))] }),
        item(paragraph(text('Second'))),
      ],
    },
    { type: 'codeBlock', attrs: {}, content: [text('This is Code Block')] },
    { type: 'codeBlock', attrs: { language: 'typescript' }, content: [text('const list: string[] = [];\nconst ok = 1 < 2;')] },
    { type: 'blockquote', content: [paragraph(text('Quote')), { type: 'bulletList', content: [item(paragraph(text('Quoted item')))] }] },
    { type: 'horizontalRule' },
    paragraph(text('A line'), lineBreak, text('after a break')),
    paragraph(assetImage(IDS.redAsset, 'Red asset')),
    paragraph(
      text('Inline '),
      assetImage(IDS.blueAsset, 'Blue asset'),
      text(', '),
      assetImage(IDS.redAsset, 'Linked asset', link('https://localess.app/rich-text-image')),
      text(' and '),
      { type: 'image', attrs: { src: pixel, alt: 'Pasted image', title: 'Image title' } }
    ),
    {
      type: 'table',
      content: [
        row('tableHeader', paragraph(text('Name')), paragraph(text('Value')), paragraph(text('Note'))),
        row('tableCell', paragraph(text('Cell', [{ type: 'bold' }])), paragraph(text('42')), paragraph(text('a'), lineBreak, text('b'))),
        row('tableCell', paragraph(assetImage(IDS.blueAsset, 'Asset in a cell')), paragraph(), paragraph()),
      ],
    },
    paragraph(text('The end')),
  ],
};

/**
 * Every construct `parseMarkdownToRichText` supports, with an underline and characters as the Localess editor writes them. Raw HTML stays
 * as text, a `javascript:` link renders as its text, and an image with an unsafe address as its `alt`.
 */
export const markdown = `# Markdown H1

## Markdown H2

### Markdown H3

#### Markdown H4

##### Markdown H5

###### Markdown H6

Setext heading
--------------

**Bold**, *italic*, ~~strike~~, <u>underline</u>, \`code\` and **bold with *italic* inside**.
A soft-wrapped line, and \\*escaped stars\\*, 1 &lt; 2 &amp; 3.${'  '}
A line after a break.

[Link](https://example.com/markdown), [trusted link](https://localess.app/markdown), [internal link](/en/targets/alpha) and [unsafe link](javascript:window.e2eInjected=true)

1. First
2. Second

Between lists

3. Third

- One
  - Nested
- Two

> Quote
>
> - Quoted item

\`\`\`typescript
const ok = 1 < 2;
\`\`\`

---

<script>window.e2eInjected = true</script>

Raw <img src="x" onerror="window.e2eInjected=true"> and ![unsafe image](javascript:window.e2eInjected=true)

Inline ![dot](${pixel}), one [in a link ![linked](${pixel})](https://localess.app/image), then an image of its own:

![Red pixel](${pixel} "Image title")

| Name     | Value |  Note  |
| -------- | ----: | :----: |
| **Cell** |    42 | a \\| b |
| Short    |
`;
