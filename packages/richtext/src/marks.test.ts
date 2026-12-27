import { describe, expect, it } from 'vitest';

import { buildMarkTree } from './marks.js';

const bold = { type: 'bold' } as const;
const italic = { type: 'italic' } as const;
const link = { type: 'link', attrs: { href: 'https://x.com' } } as const;
const otherLink = { type: 'link', attrs: { href: 'https://y.com' } } as const;

describe('buildMarkTree', () => {
  it('reads a text that is not a string as empty, and drops marks that are not marks', () => {
    expect(buildMarkTree([{ text: undefined as any }])).toEqual([{ kind: 'text', text: '' }]);
    expect(buildMarkTree([{ text: 'a', marks: [null, { type: 'bold' }] as any }])).toEqual([
      { kind: 'mark', mark: { type: 'bold' }, children: [{ kind: 'text', text: 'a' }] },
    ]);
    expect(buildMarkTree([{ text: 'a', marks: 'bold' as any }])).toEqual([{ kind: 'text', text: 'a' }]);
  });

  it('returns bare text segments for unmarked text', () => {
    expect(buildMarkTree([{ text: 'a' }, { text: 'b' }])).toEqual([
      { kind: 'text', text: 'a' },
      { kind: 'text', text: 'b' },
    ]);
  });

  it('wraps marked text', () => {
    expect(buildMarkTree([{ text: 'a', marks: [bold] }])).toEqual([{ kind: 'mark', mark: bold, children: [{ kind: 'text', text: 'a' }] }]);
  });

  it('merges adjacent nodes sharing an outer mark', () => {
    expect(
      buildMarkTree([
        { text: 'a', marks: [bold] },
        { text: 'b', marks: [bold, italic] },
      ])
    ).toEqual([
      {
        kind: 'mark',
        mark: bold,
        children: [
          { kind: 'text', text: 'a' },
          { kind: 'mark', mark: italic, children: [{ kind: 'text', text: 'b' }] },
        ],
      },
    ]);
  });

  it('merges a link spanning differently-marked text into one group', () => {
    const tree = buildMarkTree([
      { text: 'go ', marks: [link] },
      { text: 'bold', marks: [link, bold] },
      { text: ' now', marks: [link] },
    ]);
    expect(tree).toHaveLength(1);
    expect((tree[0] as any).mark).toEqual(link);
    expect((tree[0] as any).children).toEqual([
      { kind: 'text', text: 'go ' },
      { kind: 'mark', mark: bold, children: [{ kind: 'text', text: 'bold' }] },
      { kind: 'text', text: ' now' },
    ]);
  });

  it('does not merge links with different attrs', () => {
    const tree = buildMarkTree([
      { text: 'a', marks: [link] },
      { text: 'b', marks: [otherLink] },
    ]);
    expect(tree).toHaveLength(2);
  });

  it('closes and reopens marks when the shared prefix breaks', () => {
    const tree = buildMarkTree([
      { text: 'a', marks: [bold] },
      { text: 'b', marks: [italic] },
    ]);
    expect(tree).toEqual([
      { kind: 'mark', mark: bold, children: [{ kind: 'text', text: 'a' }] },
      { kind: 'mark', mark: italic, children: [{ kind: 'text', text: 'b' }] },
    ]);
  });

  it('keeps the text of a link without a usable href, not the link', () => {
    const blocked = (href: any) => buildMarkTree([{ text: 'a', marks: [{ type: 'link', attrs: { href } }, bold] }]);
    for (const href of ['java\tscript:alert(1)', '', null, undefined]) {
      expect(blocked(href)).toEqual([{ kind: 'mark', mark: bold, children: [{ kind: 'text', text: 'a' }] }]);
    }
    expect(buildMarkTree([{ text: 'a', marks: [{ type: 'link' }] as any }])).toEqual([{ kind: 'text', text: 'a' }]);
  });
});

describe('buildMarkTree with nodes other than text', () => {
  it('folds an image and a line break into the marks around them, without their own', () => {
    const run = [
      { type: 'text' as const, text: 'a', marks: [bold] },
      { type: 'image' as const, attrs: { src: '/a.png' }, marks: [bold] },
      { type: 'hardBreak' as const },
    ];
    expect(buildMarkTree(run)).toEqual([
      {
        kind: 'mark',
        mark: bold,
        children: [
          { kind: 'text', text: 'a' },
          { kind: 'node', node: { type: 'image', attrs: { src: '/a.png' } } },
        ],
      },
      { kind: 'node', node: { type: 'hardBreak' } },
    ]);
    expect(run[1].marks).toEqual([bold]);
  });
});
