import { describe, expect, it } from 'vitest';

import type { ContentRichText, LocalessRichTextDocument, LocalessRichTextNode } from './model.js';

describe('LocalessRichText types and ContentRichText', () => {
  // A field typed with the exact editor types must still go wherever the model's `ContentRichText` is expected.
  it('fits a document and every node kind, marks and attrs included, into ContentRichText', () => {
    const nodes: LocalessRichTextNode[] = [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Title' }] },
      { type: 'orderedList', attrs: { start: 3 }, content: [{ type: 'listItem', content: [] }] },
      { type: 'codeBlock', attrs: { language: null }, content: [{ type: 'text', text: 'x' }] },
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Docs', marks: [{ type: 'bold' }, { type: 'link', attrs: { href: '/docs', target: null } }] }],
      },
      { type: 'horizontalRule' },
      { type: 'image', attrs: { src: '/a.png', alt: null }, marks: [{ type: 'bold' }] },
      {
        type: 'table',
        content: [
          { type: 'tableRow', content: [{ type: 'tableCell', attrs: { align: 'right', colspan: 2 }, content: [{ type: 'hardBreak' }] }] },
        ],
      },
    ];
    const doc: LocalessRichTextDocument = { type: 'doc', content: nodes };

    const asModel: ContentRichText = doc;
    const nodeAsModel: ContentRichText[] = nodes;

    expect(asModel.content).toHaveLength(7);
    expect(nodeAsModel[3].content?.[0].marks?.[1].attrs?.href).toBe('/docs');
  });
});
