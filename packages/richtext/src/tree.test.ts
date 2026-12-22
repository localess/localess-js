import { afterEach, describe, expect, it, vi } from 'vitest';

import { escapeAttr, escapeHtml } from './escape.js';
import {
  richTextAssetFixtures,
  richTextAssetLink,
  richTextAttributesFixtures,
  richTextFixtures,
  richTextMarkdownAttributesFixtures,
  richTextMarkdownFixtures,
} from './test-utils/fixtures.js';
import { buildRichTextTree, type RichTextTreeNode } from './tree.js';

const VOID = new Set(['hr', 'img', 'br']);

function toHtml(nodes: RichTextTreeNode<string>[]): string {
  return nodes
    .map(node => {
      if (node.kind === 'text') return escapeHtml(node.text);
      if (node.kind === 'component') return `[${node.component} ${JSON.stringify(node.props)}]${toHtml(node.children)}[/]`;
      const attrs = Object.entries(node.attrs).map(([name, value]) => ` ${name}="${escapeAttr(String(value))}"`);
      const open = `<${node.tag}${attrs.join('')}>`;
      return VOID.has(node.tag) ? open : `${open}${toHtml(node.children)}</${node.tag}>`;
    })
    .join('');
}

afterEach(() => vi.restoreAllMocks());

describe('buildRichTextTree against the fixture corpora', () => {
  for (const { title, input, expected } of [...richTextFixtures, ...richTextMarkdownFixtures]) {
    it(title, () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      expect(toHtml(buildRichTextTree<string>(input))).toBe(expected);
    });
  }

  for (const { title, input, attributes, expected } of [...richTextAttributesFixtures, ...richTextMarkdownAttributesFixtures]) {
    it(title, () => {
      expect(toHtml(buildRichTextTree<string>(input, { attributes }))).toBe(expected);
    });
  }

  for (const { title, input, expected } of richTextAssetFixtures) {
    it(title, () => {
      expect(toHtml(buildRichTextTree<string>(input, { assetLink: richTextAssetLink }))).toBe(expected);
    });
  }

  it('skips a name that is not an attribute name', () => {
    const attributes = { horizontalRule: { 'x><script': 'y', class: 'rule' } };
    expect(buildRichTextTree({ type: 'horizontalRule' }, { attributes })).toEqual([
      { kind: 'element', tag: 'hr', attrs: { class: 'rule' }, children: [] },
    ]);
  });
});

describe('buildRichTextTree components', () => {
  const text = (value: string, ...marks: any[]): any => ({ type: 'text', text: value, ...(marks.length > 0 ? { marks } : {}) });
  const link = (href: string): any => ({ type: 'link', attrs: { href, target: null, class: 'editor' } });

  it('replaces nodes and marks at every depth, with their props', () => {
    const input: any = {
      type: 'bulletList',
      content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [text('a', link('/a'))] }] }],
    };
    expect(toHtml(buildRichTextTree(input, { components: { listItem: 'Item', link: 'Link' } }))).toBe(
      '<ul>[Item {}]<p>[Link {"href":"/a","class":"editor"}]a[/]</p>[/]</ul>'
    );
  });

  it('merges a link across formatting into one component', () => {
    const input: any = { type: 'paragraph', content: [text('a ', link('/a')), text('b', link('/a'), { type: 'bold' })] };
    expect(toHtml(buildRichTextTree(input, { components: { link: 'Link' } }))).toBe(
      '<p>[Link {"href":"/a","class":"editor"}]a <strong>b</strong>[/]</p>'
    );
  });

  it('uses the component of a heading level before that of every heading', () => {
    const input: any = [1, 2].map(level => ({ type: 'heading', attrs: { level }, content: [text('T')] }));
    expect(toHtml(buildRichTextTree(input, { components: { heading: 'Heading', h1: 'Title' } }))).toBe(
      '[Title {"level":1,"text":"T"}]T[/][Heading {"level":2,"text":"T"}]T[/]'
    );
  });

  it('gives a text component the marks, and its text as children', () => {
    const input: any = { type: 'paragraph', content: [text('a', { type: 'bold' }), text('b')] };
    expect(toHtml(buildRichTextTree(input, { components: { text: 'Text' } }))).toBe(
      '<p>[Text {"text":"a","marks":[{"type":"bold"}]}]a[/][Text {"text":"b"}]b[/]</p>'
    );
  });

  it('renders a link without a usable URL as its text, without the component', () => {
    const input: any = { type: 'paragraph', content: [text('a', link('javascript:alert(1)'))] };
    expect(toHtml(buildRichTextTree(input, { components: { link: 'Link' } }))).toBe('<p>a</p>');
  });

  it('ignores the attributes of a type with a component', () => {
    const options = { components: { paragraph: 'P' }, attributes: { paragraph: { class: 'x' } } };
    expect(toHtml(buildRichTextTree({ type: 'paragraph', content: [text('a')] }, options))).toBe('[P {}]a[/]');
  });

  it('gives a type the model does not have its stored attributes, and warns once per type without one', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const input: any = [
      { type: 'video', attrs: { src: 'v.mp4' } },
      { type: 'video', attrs: { src: 'w.mp4' } },
    ];
    expect(toHtml(buildRichTextTree(input, { components: { video: 'Video' } }))).toBe(
      '[Video {"attrs":{"src":"v.mp4"}}][/][Video {"attrs":{"src":"w.mp4"}}][/]'
    );
    expect(warn).not.toHaveBeenCalled();
    expect(buildRichTextTree(input)).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('buildRichTextTree with images and tables', () => {
  const link = { type: 'link', attrs: { href: '/a' } };

  it('gives an image component its props, inside the marks around it', () => {
    const input = { type: 'paragraph', content: [{ type: 'image', attrs: { src: '/a.png', alt: 'A' }, marks: [link] }] };
    expect(toHtml(buildRichTextTree(input, { components: { image: 'Img' } }))).toBe(
      '<p><a href="/a">[Img {"src":"/a.png","alt":"A"}][/]</a></p>'
    );
  });

  it('does not call an image component without a usable src', () => {
    const input = { type: 'image', attrs: { src: 'javascript:x', alt: 'A' } };
    expect(toHtml(buildRichTextTree(input, { components: { image: 'Img' } }))).toBe('<p>A</p>');
  });

  it('gives a table component the thead and tbody as children', () => {
    const cell = (type: string) => ({
      type: 'tableRow',
      content: [{ type, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] }] }],
    });
    const input = { type: 'table', content: [cell('tableHeader'), cell('tableCell')] };
    expect(toHtml(buildRichTextTree(input, { components: { table: 'Table', tableCell: 'Cell' } }))).toBe(
      '[Table {}]<thead><tr><th>x</th></tr></thead><tbody><tr>[Cell {}]x[/]</tr></tbody>[/]'
    );
  });

  it('keeps an image out of the run of text a text component gets', () => {
    const input = {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'a' },
        { type: 'image', attrs: { src: '/a.png', alt: '' } },
      ],
    };
    expect(toHtml(buildRichTextTree(input, { components: { text: 'Text' } }))).toBe(
      '<p>[Text {"text":"a"}]a[/]<img src="/a.png" alt=""></p>'
    );
  });
});
