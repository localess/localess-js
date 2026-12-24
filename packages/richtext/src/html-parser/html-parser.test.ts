import { afterEach, describe, expect, it, vi } from 'vitest';

import { RichTextParseError } from '../parse-common.js';
import { renderRichTextToHtml } from '../render-html.js';
import { parseHtmlToRichText } from './index.js';

const parse = (html: string, options?: Parameters<typeof parseHtmlToRichText>[1]) => parseHtmlToRichText(html, options);
const content = (html: string) => parse(html).doc.content ?? [];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('never-throws contract', () => {
  it.each([
    ['empty string', ''],
    ['whitespace only', '   \n  '],
    ['text with no tags', 'bare text'],
  ])('%s does not throw', (_label, html) => {
    expect(() => parse(html)).not.toThrow();
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
  ])('%s yields an empty doc', (_label, input) => {
    const result = parseHtmlToRichText(input as unknown as string);

    expect(result.doc).toEqual({ type: 'doc', content: [] });
    expect(result.unsupported).toEqual([]);
  });

  it.each([
    ['unclosed tag', '<p>open'],
    ['stray close tag', 'text</p>'],
    ['stray less-than', 'a < b'],
    ['mismatched nesting', '<p><strong>x</p></strong>'],
    ['unterminated comment', '<p>a</p><!-- never closed'],
    ['bare angle bracket in text', '<p>5 < 6 and 7 > 6</p>'],
  ])('malformed input: %s does not throw', (_label, html) => {
    expect(() => parse(html)).not.toThrow();
  });
});

describe('block nodes', () => {
  it('parses a paragraph', () => {
    expect(content('<p>Hello</p>')).toEqual([{ type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] }]);
  });

  it.each([1, 2, 3, 4, 5, 6])('parses an h%i', level => {
    expect(content(`<h${level}>T</h${level}>`)).toEqual([{ type: 'heading', attrs: { level }, content: [{ type: 'text', text: 'T' }] }]);
  });

  it('parses a bullet list', () => {
    expect(content('<ul><li><p>a</p></li></ul>')).toEqual([
      { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] }] },
    ]);
  });

  it('parses an ordered list without start', () => {
    const [list] = content('<ol><li><p>a</p></li></ol>') as any[];

    expect(list.type).toBe('orderedList');
    expect(list.attrs).toBeUndefined();
  });

  it('parses an ordered list with start', () => {
    const [list] = content('<ol start="5"><li><p>a</p></li></ol>') as any[];

    expect(list.attrs).toEqual({ start: 5 });
  });

  it('omits start when it is 1, matching the renderer', () => {
    const [list] = content('<ol start="1"><li><p>a</p></li></ol>') as any[];

    expect(list.attrs).toBeUndefined();
  });

  it('wraps bare list item text in a paragraph', () => {
    expect(content('<ul><li>a</li></ul>')).toEqual([
      { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] }] },
    ]);
  });

  it('parses a code block without a language', () => {
    expect(content('<pre><code>x = 1</code></pre>')).toEqual([{ type: 'codeBlock', content: [{ type: 'text', text: 'x = 1' }] }]);
  });

  it('parses a code block with a language', () => {
    expect(content('<pre><code class="language-ts">const x = 1;</code></pre>')).toEqual([
      { type: 'codeBlock', attrs: { language: 'ts' }, content: [{ type: 'text', text: 'const x = 1;' }] },
    ]);
  });

  it('preserves whitespace inside a code block', () => {
    const [block] = content('<pre><code>line 1\n  indented</code></pre>') as any[];

    expect(block.content[0].text).toBe('line 1\n  indented');
  });

  it('parses a blockquote', () => {
    expect(content('<blockquote><p>a</p></blockquote>')).toEqual([
      { type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] },
    ]);
  });

  it('wraps bare blockquote text in a paragraph', () => {
    expect(content('<blockquote>a</blockquote>')).toEqual([
      { type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] },
    ]);
  });

  it('parses a horizontal rule', () => {
    expect(content('<p>a</p><hr><p>b</p>').map(node => node.type)).toEqual(['paragraph', 'horizontalRule', 'paragraph']);
  });

  it('closes an open paragraph at a horizontal rule, as browsers do', () => {
    expect(content('<p>a<hr>b</p>').map(node => node.type)).toEqual(['paragraph', 'horizontalRule', 'paragraph']);
  });

  it('drops a horizontal rule inside a heading', () => {
    expect(renderRichTextToHtml(parse('<h1>a<hr>b</h1>').doc)).toBe('<h1>ab</h1>');
  });

  it('wraps loose top-level text in a paragraph', () => {
    expect(content('bare text')).toEqual([{ type: 'paragraph', content: [{ type: 'text', text: 'bare text' }] }]);
  });

  it('treats div and span as transparent', () => {
    expect(content('<div><p>a</p></div>')).toEqual([{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }]);
  });

  it('drops whitespace between block tags', () => {
    expect(content('<p>a</p>\n  <p>b</p>')).toHaveLength(2);
  });
});

describe('loose text', () => {
  const roundTrip = (html: string) => renderRichTextToHtml(parse(html).doc);
  const noBareText = (html: string) => content(html).every(node => node.type !== 'text');

  it.each([
    ['inline content at the top level', 'hello <b>x</b>', '<p>hello <strong>x</strong></p>'],
    ['inline elements with a space between them', '<b>a</b> <i>b</i>', '<p><strong>a</strong> <em>b</em></p>'],
    ['text after a paragraph', '<p>a</p>b', '<p>a</p><p>b</p>'],
    ['text around a paragraph', 'a<p>b</p>c', '<p>a</p><p>b</p><p>c</p>'],
    ['text in sibling divs', '<div>a</div><div>b</div>', '<p>a</p><p>b</p>'],
    ['text and a heading in a section', '<section>\n  <h2>T</h2>\n  text\n</section>', '<h2>T</h2><p>text</p>'],
    ['text in divs in a list item', '<ul><li><div>a</div><div>b</div></li></ul>', '<ul><li><p>a</p><p>b</p></li></ul>'],
    ['whitespace at the ends of loose text', ' <b>a</b> b ', '<p><strong>a</strong> b</p>'],
  ])('wraps %s in paragraphs', (_label, html, expected) => {
    expect(roundTrip(html)).toBe(expected);
    expect(noBareText(html)).toBe(true);
  });

  it('gives each part of an unwrapped element a paragraph', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(roundTrip('<dl><dt>a</dt><dd>b</dd></dl>')).toBe('<p>a</p><p>b</p>');
    expect(noBareText('<dl><dt>a</dt><dd>b</dd></dl>')).toBe(true);
  });

  it('does not wrap a block-level wrapper inside a paragraph', () => {
    expect(roundTrip('<p>a<div>b</div>c</p>')).toBe('<p>abc</p>');
  });

  it('drops whitespace between blocks', () => {
    expect(content('<p>a</p>\n  <p>b</p>\n')).toHaveLength(2);
    expect(content('<b>a</b>\n')).toEqual([{ type: 'paragraph', content: [{ type: 'text', text: 'a', marks: [{ type: 'bold' }] }] }]);
  });
});

describe('the content each node has in the editor', () => {
  const roundTrip = (html: string) => renderRichTextToHtml(parse(html).doc);

  it.each([
    [
      'a list item without an end tag',
      '<ul><li>a<li>b<ul><li>c</ul></ul>',
      '<ul><li><p>a</p></li><li><p>b</p><ul><li><p>c</p></li></ul></li></ul>',
    ],
    ['a paragraph without an end tag', '<p>a<p>b', '<p>a</p><p>b</p>'],
    [
      'cells and rows without end tags',
      '<table><tr><td>a<td>b<tr><td>c</table>',
      '<table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td></tr></tbody></table>',
    ],
    [
      'content after a nested list',
      '<ul><li>a<ul><li>b</li></ul>c</li><li>d</li></ul>',
      '<ul><li><p>a</p><ul><li><p>b</p></li></ul><p>c</p></li><li><p>d</p></li></ul>',
    ],
    [
      'content after nested marks and quotes',
      '<blockquote><blockquote>a</blockquote><b>b<b>c</b>d</b></blockquote>',
      '<blockquote><blockquote><p>a</p></blockquote><p><strong>bcd</strong></p></blockquote>',
    ],
    [
      'a list next to the items of a list',
      '<ul><li>a</li><ul><li>b</li></ul><li>c</li></ul>',
      '<ul><li><p>a</p><ul><li><p>b</p></li></ul></li><li><p>c</p></li></ul>',
    ],
    ['text next to the items of a list', '<ul>a <b>b</b><li>c</li></ul>', '<ul><li><p>a <strong>b</strong></p></li><li><p>c</p></li></ul>'],
    ['items without a list', '<li>a</li><li>b</li><p>c</p>', '<ul><li><p>a</p></li><li><p>b</p></li></ul><p>c</p>'],
    ['a list in a paragraph', '<p>a<ul><li>b</li></ul>c</p>', '<p>a</p><ul><li><p>b</p></li></ul><p>c</p>'],
    ['blocks in a heading', '<h1><p>a</p><p>b</p></h1>', '<h1>a<br>b</h1>'],
    ['a link in a link', '<a href="/a">a<a href="/b">b</a></a>', '<p><a href="/a">a</a><a href="/b">b</a></p>'],
    ['an empty list', 'a<ul></ul>', '<p>a</p>'],
  ])('fits %s', (_label, html, expected) => {
    expect(roundTrip(html)).toBe(expected);
  });

  it('starts a list item with a paragraph, which is not shown before another block', () => {
    expect(parse('<ul><li><h2>a</h2></li><li></li></ul>').doc.content).toEqual([
      {
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [{ type: 'paragraph' }, { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'a' }] }],
          },
          { type: 'listItem', content: [{ type: 'paragraph' }] },
        ],
      },
    ]);
    expect(roundTrip('<ul><li><h2>a</h2></li></ul>')).toBe('<ul><li><h2>a</h2></li></ul>');
  });
});

describe('marks', () => {
  const mark = (html: string) => (content(html)[0] as any).content[0].marks;

  it.each([
    ['strong', 'bold'],
    ['b', 'bold'],
    ['em', 'italic'],
    ['i', 'italic'],
    ['s', 'strike'],
    ['strike', 'strike'],
    ['del', 'strike'],
    ['u', 'underline'],
    ['code', 'code'],
  ])('<%s> becomes the %s mark', (tag, type) => {
    expect(mark(`<p><${tag}>x</${tag}></p>`)).toEqual([{ type }]);
  });

  it('parses a link with all attributes', () => {
    expect(mark('<p><a href="https://example.com" target="_blank" rel="noopener" class="c">x</a></p>')).toEqual([
      { type: 'link', attrs: { href: 'https://example.com', target: '_blank', rel: 'noopener', class: 'c' } },
    ]);
  });

  it('nulls absent link attributes', () => {
    expect(mark('<p><a href="/x">x</a></p>')).toEqual([{ type: 'link', attrs: { href: '/x', target: null, rel: null, class: null } }]);
  });

  it('keeps nested marks in source order', () => {
    expect(mark('<p><strong><em>x</em></strong></p>')).toEqual([{ type: 'bold' }, { type: 'italic' }]);
  });

  it('round-trips a deeply nested mark combination', () => {
    const html = '<p><strong><em><u>x</u></em></strong></p>';

    expect(renderRichTextToHtml(parse(html).doc)).toBe(html);
  });

  it('does not turn a code block wrapper into a code mark', () => {
    const [block] = content('<pre><code>x</code></pre>') as any[];

    expect(block.content[0].marks).toBeUndefined();
  });
});

describe('href sanitization', () => {
  const href = (url: string) => (content(`<p><a href="${url}">x</a></p>`)[0] as any).content[0].marks[0].attrs.href;

  it.each([
    ['javascript:alert(1)', ''],
    ['JavaScript:alert(1)', ''],
    ['data:text/html;base64,PHA+', ''],
    ['vbscript:x', ''],
    ['java&#x09;script:alert(1)', ''],
    ['java&#10;script:alert(1)', ''],
    ['&#x01;javascript:alert(1)', ''],
  ])('%s is emptied', (input, expected) => {
    expect(href(input)).toBe(expected);
  });

  it.each([
    ['https://example.com', 'https://example.com'],
    ['http://example.com', 'http://example.com'],
    ['mailto:a@b.com', 'mailto:a@b.com'],
    ['tel:+123', 'tel:+123'],
    ['/relative/path', '/relative/path'],
    ['#anchor', '#anchor'],
    ['?query=1', '?query=1'],
  ])('%s survives', (input, expected) => {
    expect(href(input)).toBe(expected);
  });
});

describe('unsupported policy', () => {
  const details = '<details><summary>more</summary></details>';

  it('unwraps by default, keeping the text', () => {
    const { doc, unsupported } = parse(details);

    expect(renderRichTextToHtml(doc)).toBe('<p>more</p>');
    expect(unsupported).toEqual([
      { element: 'details', action: 'unwrapped', count: 1 },
      { element: 'summary', action: 'unwrapped', count: 1 },
    ]);
  });

  it('skips the element and its content with skip', () => {
    const { doc, unsupported } = parse(details, { unsupported: 'skip' });

    expect(renderRichTextToHtml(doc)).toBe('');
    expect(unsupported).toEqual([{ element: 'details', action: 'skipped', count: 1 }]);
  });

  it('throws with throw, naming the element', () => {
    expect(() => parse(details, { unsupported: 'throw' })).toThrow(RichTextParseError);
    expect(() => parse(details, { unsupported: 'throw' })).toThrow(/details/);
  });

  it('exposes the element on the error', () => {
    try {
      parse(details, { unsupported: 'throw' });
      expect.unreachable('should have thrown');
    } catch (error) {
      expect((error as RichTextParseError).element).toBe('details');
    }
  });

  it('counts repeated occurrences accurately', () => {
    const { unsupported } = parse('<aside>a</aside><aside>b</aside><aside>c</aside>');

    expect(unsupported).toEqual([{ element: 'aside', action: 'unwrapped', count: 3 }]);
  });

  it('reports each element type separately', () => {
    const { unsupported } = parse('<aside>a</aside><video>b</video>');

    expect(unsupported.map(u => u.element)).toEqual(['aside', 'video']);
  });

  it('is empty for fully representable input', () => {
    expect(parse('<p>a</p><h2>b</h2><ul><li><p>c</p></li></ul>').unsupported).toEqual([]);
  });

  it('always drops script and style content regardless of policy', () => {
    const { doc } = parse('<p>a</p><script>evil()</script><style>.x{}</style>');

    expect(renderRichTextToHtml(doc)).toBe('<p>a</p>');
  });
});

describe('warnings', () => {
  it('warns once per unsupported element type per parse', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    parse('<aside>a</aside><aside>b</aside>');

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('warns separately for different element types', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    parse('<aside>a</aside><video>b</video>');

    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('resets between parses', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    parse('<aside>a</aside>');
    parse('<aside>b</aside>');

    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('is silent in production', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      parse('<aside>a</aside>');
      expect(warn).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});

describe('entities', () => {
  it('decodes named and numeric references', () => {
    const [paragraph] = content('<p>&amp; &lt; &gt; &#65; &#x42;</p>') as any[];

    expect(paragraph.content[0].text).toBe('& < > A B');
  });

  it('leaves unknown references verbatim rather than dropping text', () => {
    const [paragraph] = content('<p>&notareal;</p>') as any[];

    expect(paragraph.content[0].text).toBe('&notareal;');
  });

  it('decodes entities inside attribute values', () => {
    const marks = (content('<p><a href="/a?x=1&amp;y=2">x</a></p>')[0] as any).content[0].marks;

    expect(marks[0].attrs.href).toBe('/a?x=1&y=2');
  });
});

describe('tables, images and line breaks', () => {
  const shown = (html: string) => renderRichTextToHtml(parse(html).doc);

  it('converts a table with its header, alignment and spans', () => {
    const { doc, unsupported } = parse(
      '<table><caption>Prices</caption><colgroup><col></colgroup><thead><tr><th align="RIGHT">a</th><th>b</th></tr></thead>' +
        '<tfoot><tr><td colspan="2" style="color: red; text-align: center"><b>c</b></td></tr></tfoot></table>'
    );

    expect(renderRichTextToHtml(doc)).toBe(
      '<p>Prices</p><table><thead><tr><th align="right">a</th><th>b</th></tr></thead>' +
        '<tbody><tr><td colspan="2" align="center"><strong>c</strong></td></tr></tbody></table>'
    );
    expect(unsupported.map(u => u.element)).toEqual(['caption']);
  });

  it('gives every cell a paragraph, as the editor stores it', () => {
    expect((parse('<table><tr><td>a</td><td></td></tr></table>').doc.content![0] as any).content[0].content).toEqual([
      { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] },
      { type: 'tableCell', content: [{ type: 'paragraph' }] },
    ]);
  });

  it('drops a table without cells', () => {
    expect(parse('<p>a</p><table></table><table><tr></tr></table>').doc.content).toHaveLength(1);
  });

  it.each([
    ['a table in a cell', '<table><tr><td>a<table><tr><td>b</td></tr></table></td></tr></table>', 2],
    ['cells without a row', '<table><td>a</td><td>b</td></table>', 1],
  ])('keeps the text of %s', (_label, html, tables) => {
    expect(shown(html).match(/<table>/g)).toHaveLength(tables);
    expect(shown(html)).toContain('b</td>');
  });

  it('closes a paragraph at a table, and ignores a cell outside one', () => {
    expect(shown('<p>a<table><tr><td>b</td></tr></table>')).toBe('<p>a</p><table><tbody><tr><td>b</td></tr></tbody></table>');
    expect(shown('<td>a</td><tr>b</tr>')).toBe('<p>a</p><p>b</p>');
    expect(shown('<h1>a <table><tr><td>b</td></tr></table></h1>')).toBe('<h1>a b</h1>');
  });

  it('converts images, with the marks around them', () => {
    expect(shown('<p>See <a href="/x"><img src="/a.png" alt="A" title="T" onerror="x"> it</a></p>')).toBe(
      '<p>See <a href="/x"><img src="/a.png" alt="A" title="T"> it</a></p>'
    );
  });

  it('puts an image outside a paragraph in one, as the editor stores it', () => {
    expect(parse('<div><img src="/a.png" alt="A"></div>').doc.content).toEqual([
      { type: 'paragraph', content: [{ type: 'image', attrs: { src: '/a.png', alt: 'A', title: null } }] },
    ]);
    expect(shown('<div><img src="/a.png" alt="A"></div>')).toBe('<img src="/a.png" alt="A">');
    expect(shown('<img src="/a.png" alt="A"> <img src="/b.png" alt="B">')).toBe(
      '<p><img src="/a.png" alt="A"> <img src="/b.png" alt="B"></p>'
    );
    expect(shown('text <img src="/a.png" alt="A">')).toBe('<p>text <img src="/a.png" alt="A"></p>');
  });

  it('shows the alt of an image with an unsafe src', () => {
    expect(shown('<img src="java&#x09;script:alert(1)" alt="A">')).toBe('<p>A</p>');
  });

  it('converts line breaks, without the whitespace after them', () => {
    expect(shown('<p>a<br>\n  <b>b</b><br/>c</p>')).toBe('<p>a<br><strong>b</strong><br>c</p>');
    expect(shown('<div>a<br></div><br><div>b</div>')).toBe('<p>a</p><p>b</p>');
    expect(shown('<pre><code>a<br>b</code></pre>')).toBe('<pre><code>a b</code></pre>');
  });
});
