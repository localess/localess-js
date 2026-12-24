import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderRichTextToHtml } from './render-html.js';

const doc = (...content: any[]) => ({ type: 'doc', content });
const p = (...content: any[]) => ({ type: 'paragraph', content });
const t = (text: string, marks?: any[]) => ({ type: 'text', text, ...(marks ? { marks } : {}) });

describe('renderRichTextToHtml', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renders empty output for null/undefined/empty docs', () => {
    expect(renderRichTextToHtml(null)).toBe('');
    expect(renderRichTextToHtml(undefined)).toBe('');
    expect(renderRichTextToHtml({ type: 'doc' })).toBe('');
  });

  it('skips what is not a node instead of throwing', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(renderRichTextToHtml([null, p(t('a'))] as any)).toBe('<p>a</p>');
    expect(renderRichTextToHtml(doc(p(null, t('a'), undefined, 'x', 1, t('b'))))).toBe('<p>ab</p>');
    expect(renderRichTextToHtml(doc({ type: 'paragraph', content: 'x' }))).toBe('<p></p>');
    expect(renderRichTextToHtml(doc({ type: 'paragraph', content: { type: 'text', text: 'a' } }))).toBe('<p></p>');
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('renders a text node without text as empty, and drops marks that are not marks', () => {
    expect(renderRichTextToHtml(doc(p({ type: 'text' }, t('a'))))).toBe('<p>a</p>');
    expect(renderRichTextToHtml(doc(p({ type: 'text', text: 42 }, t('a'))))).toBe('<p>a</p>');
    expect(renderRichTextToHtml(doc(p(t('a', [null, { type: 'bold' }] as any))))).toBe('<p><strong>a</strong></p>');
    expect(renderRichTextToHtml(doc(p({ type: 'text', text: 'a', marks: 'bold' })))).toBe('<p>a</p>');
  });

  it('applies the same guards when a custom text renderer is set', () => {
    const renderers = { text: ({ children }: { children: string }) => `[${children}]` };
    expect(renderRichTextToHtml(doc(p(null, { type: 'text' }, t('a'))), { renderers })).toBe('<p>[][a]</p>');
  });

  it('renders paragraphs and escaped text', () => {
    expect(renderRichTextToHtml(doc(p(t('a < b & c'))))).toBe('<p>a &lt; b &amp; c</p>');
  });

  it('renders headings, falling back to h1 for invalid levels (TipTap behavior)', () => {
    expect(renderRichTextToHtml(doc({ type: 'heading', attrs: { level: 3 }, content: [t('Hi')] }))).toBe('<h3>Hi</h3>');
    expect(renderRichTextToHtml(doc({ type: 'heading', attrs: { level: 9 }, content: [t('Hi')] }))).toBe('<h1>Hi</h1>');
  });

  it('renders lists with nested paragraphs', () => {
    const list = { type: 'bulletList', content: [{ type: 'listItem', content: [p(t('One'))] }] };
    expect(renderRichTextToHtml(doc(list))).toBe('<ul><li><p>One</p></li></ul>');
  });

  it('emits orderedList start only when not 1', () => {
    const ol = (start: number) => ({ type: 'orderedList', attrs: { start }, content: [{ type: 'listItem', content: [p(t('x'))] }] });
    expect(renderRichTextToHtml(doc(ol(1)))).toBe('<ol><li><p>x</p></li></ol>');
    expect(renderRichTextToHtml(doc(ol(3)))).toBe('<ol start="3"><li><p>x</p></li></ol>');
  });

  it('renders codeBlock as pre>code with the language class on code', () => {
    const cb = { type: 'codeBlock', attrs: { language: 'js' }, content: [t('const x = 1;')] };
    expect(renderRichTextToHtml(doc(cb))).toBe('<pre><code class="language-js">const x = 1;</code></pre>');
  });

  it('folds marks with marks[0] outermost and merges adjacent shared marks', () => {
    const html = renderRichTextToHtml(doc(p(t('a', [{ type: 'bold' }]), t('b', [{ type: 'bold' }, { type: 'italic' }]))));
    expect(html).toBe('<p><strong>a<em>b</em></strong></p>');
  });

  it('merges a link spanning marked text into a single <a>', () => {
    const link = { type: 'link', attrs: { href: 'https://x.com', target: '_blank', rel: 'noopener noreferrer nofollow', class: null } };
    const html = renderRichTextToHtml(doc(p(t('go ', [link]), t('bold', [link, { type: 'bold' }]), t(' now', [link]))));
    expect(html).toBe('<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://x.com">go <strong>bold</strong> now</a></p>');
  });

  it('renders a link with a javascript: href as its text', () => {
    const link = { type: 'link', attrs: { href: 'javascript:alert(1)' } };
    expect(renderRichTextToHtml(doc(p(t('x', [link]))))).toBe('<p>x</p>');
  });

  it('skips unknown node types with one dev warning per type per render', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const html = renderRichTextToHtml(doc({ type: 'schema', attrs: { data: {} } }, { type: 'schema' }, p(t('kept'))));
    expect(html).toBe('<p>kept</p>');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('applies custom node renderers with pre-rendered children', () => {
    const html = renderRichTextToHtml(doc(p(t('Hello'))), {
      renderers: { paragraph: ({ children }) => `<div class="rt-p">${children}</div>` },
    });
    expect(html).toBe('<div class="rt-p">Hello</div>');
  });

  it('applies custom mark renderers', () => {
    const html = renderRichTextToHtml(doc(p(t('x', [{ type: 'bold' }]))), {
      renderers: { bold: ({ children }) => `<b class="loud">${children}</b>` },
    });
    expect(html).toBe('<p><b class="loud">x</b></p>');
  });

  it('passes a sanitized href to custom link renderers, and never calls them for a blocked one', () => {
    const link = (href: string) => ({ type: 'link', attrs: { href } });
    const html = renderRichTextToHtml(doc(p(t('x', [link(' /a ')]), t('y', [link('java\tscript:alert(1)')]))), {
      renderers: { link: ({ attrs, children }) => `<a class="app" href="${attrs?.href}">${children}</a>` },
    });
    expect(html).toBe('<p><a class="app" href="/a">x</a>y</p>');
  });

  it('uses the renderer of a heading level before the one for every level, and leaves it out of the context', () => {
    const heading = (level: number) => ({ type: 'heading', attrs: { level }, content: [t(`H${level}`)] });
    const html = renderRichTextToHtml(doc(heading(1), heading(2)), {
      renderers: {
        h1: ({ content, attrs, context }) => `<i>${renderRichTextToHtml({ type: 'heading', attrs, content } as any, context)}</i>`,
        heading: ({ children }) => `<b>${children}</b>`,
      },
    });
    expect(html).toBe('<i><b>H1</b></i><b>H2</b>');
  });

  it('does not take a type named after an object method for an override', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(renderRichTextToHtml(doc({ type: 'constructor' }, p(t('a'))), { renderers: {} })).toBe('<p>a</p>');
  });

  it('applies a custom node renderer at every depth', () => {
    const list = (...items: any[]) => ({ type: 'bulletList', content: items.map(content => ({ type: 'listItem', content })) });
    const html = renderRichTextToHtml(doc(list([p(t('a')), list([p(t('b'))])])), {
      renderers: { bulletList: ({ children }) => `<ul class="x">${children}</ul>` },
    });
    expect(html).toBe('<ul class="x"><li><p>a</p><ul class="x"><li><p>b</p></li></ul></li></ul>');
  });

  it('prevents infinite loops: a custom renderer can re-render its node via props.context', () => {
    const html = renderRichTextToHtml(doc({ type: 'heading', attrs: { level: 2 }, content: [t('T')] }), {
      renderers: {
        heading: props =>
          `<section>${renderRichTextToHtml({ type: 'heading', attrs: props.attrs, content: props.content } as any, { renderers: props.context.renderers })}</section>`,
      },
    });
    expect(html).toBe('<section><h2>T</h2></section>');
  });
});

describe('custom renderers of images and tables', () => {
  it('gives an image its checked src and no marks, which are around it', () => {
    const image = vi.fn(() => '<x-img></x-img>');
    const input = { type: 'image', attrs: { src: ' /a.png', alt: 'A' }, marks: [{ type: 'bold' }] };
    expect(renderRichTextToHtml(input, { renderers: { image } })).toBe('<strong><x-img></x-img></strong>');
    const [props] = image.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(props.attrs).toEqual({ src: '/a.png', alt: 'A' });
    expect(props.marks).toBeUndefined();
  });

  it('gives a table its rendered thead and tbody', () => {
    const row = { type: 'tableRow', content: [{ type: 'tableHeader', content: [] }] };
    const renderers = { table: ({ children }: { children: string }) => `<div><table>${children}</table></div>` };
    expect(renderRichTextToHtml({ type: 'table', content: [row] }, { renderers })).toBe(
      '<div><table><thead><tr><th></th></tr></thead></table></div>'
    );
  });

  it('survives malformed tables and images', () => {
    const input = [
      { type: 'table' },
      { type: 'table', content: [null, { type: 'tableRow', content: 'x' }] },
      { type: 'image' },
      { type: 'image', attrs: { src: 5 } },
    ];
    expect(renderRichTextToHtml(input as any)).toBe('<table></table><table><tbody><tr></tr></tbody></table><img src="5" alt="">');
  });
});
