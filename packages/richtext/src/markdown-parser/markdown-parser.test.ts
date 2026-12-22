import { afterEach, describe, expect, it, vi } from 'vitest';

import { RichTextParseError } from '../parse-common.js';
import { renderRichTextToHtml } from '../render-html.js';
import { parseMarkdownToRichText } from './index.js';

const parse = (markdown: string, options?: Parameters<typeof parseMarkdownToRichText>[1]) => parseMarkdownToRichText(markdown, options);
const html = (markdown: string) => renderRichTextToHtml(parse(markdown).doc);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('never-throws contract', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['empty string', ''],
    ['whitespace only', '   \n\n  '],
  ])('%s yields an empty doc', (_label, input) => {
    const result = parseMarkdownToRichText(input as unknown as string);

    expect(result.doc).toEqual({ type: 'doc', content: [] });
    expect(result.unsupported).toEqual([]);
  });

  it.each([
    ['unclosed fence', '```ts\nconst x = 1;'],
    ['unclosed emphasis', 'a **bold'],
    ['unclosed link', '[label](https://x.com'],
    ['stray brackets', 'a ] b ( c'],
    ['lone underline', '---'],
  ])('malformed input: %s does not throw', (_label, markdown) => {
    expect(() => parse(markdown)).not.toThrow();
  });
});

describe('headings', () => {
  it.each([1, 2, 3, 4, 5, 6])('parses an ATX h%i', level => {
    expect(html(`${'#'.repeat(level)} Title`)).toBe(`<h${level}>Title</h${level}>`);
  });

  it('ignores trailing hashes', () => {
    expect(html('## Title ##')).toBe('<h2>Title</h2>');
  });

  it('parses a setext h1', () => {
    expect(html('Title\n=====')).toBe('<h1>Title</h1>');
  });

  it('parses a setext h2', () => {
    expect(html('Title\n-----')).toBe('<h2>Title</h2>');
  });

  it('requires a space after the hashes', () => {
    expect(html('#NotAHeading')).toBe('<p>#NotAHeading</p>');
  });
});

describe('paragraphs', () => {
  it('parses a paragraph', () => {
    expect(html('Hello world')).toBe('<p>Hello world</p>');
  });

  it('joins soft-wrapped lines', () => {
    expect(html('one\ntwo')).toBe('<p>one two</p>');
  });

  it('separates paragraphs on a blank line', () => {
    expect(html('one\n\ntwo')).toBe('<p>one</p><p>two</p>');
  });
});

describe('lists', () => {
  it.each(['-', '*', '+'])('parses a bullet list with %s', marker => {
    expect(html(`${marker} a\n${marker} b`)).toBe('<ul><li><p>a</p></li><li><p>b</p></li></ul>');
  });

  it('parses an ordered list', () => {
    expect(html('1. a\n2. b')).toBe('<ol><li><p>a</p></li><li><p>b</p></li></ol>');
  });

  it('emits start when the list does not begin at 1', () => {
    expect(html('3. a\n4. b')).toBe('<ol start="3"><li><p>a</p></li><li><p>b</p></li></ol>');
  });

  it('omits start when the list begins at 1, matching the renderer', () => {
    expect(html('1. a')).toBe('<ol><li><p>a</p></li></ol>');
  });

  it('parses a nested list', () => {
    expect(html('- a\n  - b')).toBe('<ul><li><p>a</p><ul><li><p>b</p></li></ul></li></ul>');
  });

  it('keeps inline marks inside items', () => {
    expect(html('- **bold** item')).toBe('<ul><li><p><strong>bold</strong> item</p></li></ul>');
  });
});

describe('code blocks', () => {
  it('parses a fenced block without a language', () => {
    expect(html('```\nx = 1\n```')).toBe('<pre><code>x = 1</code></pre>');
  });

  it('parses a fenced block with a language', () => {
    expect(html('```ts\nconst x = 1;\n```')).toBe('<pre><code class="language-ts">const x = 1;</code></pre>');
  });

  it('parses a tilde fence', () => {
    expect(html('~~~\nx\n~~~')).toBe('<pre><code>x</code></pre>');
  });

  it('parses an indented code block', () => {
    expect(html('    x = 1')).toBe('<pre><code>x = 1</code></pre>');
  });

  it('does not interpret markdown inside a code block', () => {
    expect(html('```\n**not bold**\n```')).toBe('<pre><code>**not bold**</code></pre>');
  });

  it('preserves internal blank lines and indentation', () => {
    expect(html('```\na\n\n  b\n```')).toBe('<pre><code>a\n\n  b</code></pre>');
  });
});

describe('inline marks', () => {
  it.each([
    ['**bold**', '<p><strong>bold</strong></p>'],
    ['__bold__', '<p><strong>bold</strong></p>'],
    ['*italic*', '<p><em>italic</em></p>'],
    ['_italic_', '<p><em>italic</em></p>'],
    ['~~strike~~', '<p><s>strike</s></p>'],
    ['`code`', '<p><code>code</code></p>'],
  ])('parses %s', (markdown, expected) => {
    expect(html(markdown)).toBe(expected);
  });

  it('parses nested emphasis', () => {
    expect(html('**bold *and italic***')).toBe('<p><strong>bold <em>and italic</em></strong></p>');
  });

  it('treats code span contents as literal', () => {
    expect(html('`**not bold**`')).toBe('<p><code>**not bold**</code></p>');
  });

  it('honours backslash escapes', () => {
    expect(html('\\*not italic\\*')).toBe('<p>*not italic*</p>');
  });

  it('leaves an unmatched delimiter as text', () => {
    expect(html('a * b')).toBe('<p>a * b</p>');
  });

  it.each(['snake_case_name', '__init__py and a__b__c', 'https://e.com/a_b_c', '2 * 3 * 4', 'a ~~ b ~~ c', '** a **'])(
    'leaves %s as text',
    text => {
      expect(html(text)).toBe(`<p>${text}</p>`);
    }
  );

  it('skips a delimiter inside a word when closing emphasis', () => {
    expect(html('_a snake_case name_')).toBe('<p><em>a snake_case name</em></p>');
    expect(html('_see [x](/a_b)_.')).toBe('<p><em>see <a href="/a_b">x</a></em>.</p>');
  });

  it('parses a link', () => {
    expect(html('[label](https://example.com)')).toBe('<p><a href="https://example.com">label</a></p>');
  });

  it('drops a link title, which the model cannot hold', () => {
    expect(html('[label](https://example.com "Title")')).toBe('<p><a href="https://example.com">label</a></p>');
  });

  it('parses marks inside a link label', () => {
    expect(html('[**bold**](/x)')).toBe('<p><a href="/x"><strong>bold</strong></a></p>');
  });

  it('parses <u>, which the Localess editor writes for an underline', () => {
    expect(html('an <u>under**lined**</u> <U>word</U>')).toBe('<p>an <u>under<strong>lined</strong></u> <u>word</u></p>');
    expect(html('**<u>x</u>**')).toBe('<p><strong><u>x</u></strong></p>');
  });

  it('keeps an unclosed or escaped <u>, and other HTML, as text', () => {
    expect(html('a <u>b')).toBe('<p>a &lt;u&gt;b</p>');
    expect(html('\\<u>b</u>')).toBe('<p>&lt;u&gt;b&lt;/u&gt;</p>');
    expect(html('&lt;u&gt;b&lt;/u&gt;')).toBe('<p>&lt;u&gt;b&lt;/u&gt;</p>');
    expect(html('<b>b</b>')).toBe('<p>&lt;b&gt;b&lt;/b&gt;</p>');
  });

  it('decodes character references, which the Localess editor writes for < > &', () => {
    expect(html('a &lt; b &amp; c &#62; d')).toBe('<p>a &lt; b &amp; c &gt; d</p>');
    expect(html('&amp;lt; `&lt;` a & b &unknown;')).toBe('<p>&amp;lt; <code>&amp;lt;</code> a &amp; b &amp;unknown;</p>');
    expect(html('&#42;a&#42;')).toBe('<p>*a*</p>');
  });

  it('treats a lone ! before a link as text, and an escaped one as text before the link', () => {
    expect(html('Wow! [x](/x)')).toBe('<p>Wow! <a href="/x">x</a></p>');
    expect(html('\\![x](/x)')).toBe('<p>!<a href="/x">x</a></p>');
  });
});

describe('images', () => {
  it('makes an image on its own a block', () => {
    expect(html('Above\n\n![alt](/img.png "T")\n\nBelow')).toBe('<p>Above</p><img src="/img.png" alt="alt" title="T"><p>Below</p>');
    expect(html('- ![alt](/img.png)')).toBe('<ul><li><img src="/img.png" alt="alt"></li></ul>');
  });

  it('keeps an image next to text, or to another image, in the paragraph', () => {
    expect(html('See ![a **b**](/i.png) here')).toBe('<p>See <img src="/i.png" alt="a b"> here</p>');
    expect(html('![a](/a.png) ![b](/b.png)')).toBe('<p><img src="/a.png" alt="a"> <img src="/b.png" alt="b"></p>');
  });

  it('keeps the link around an image', () => {
    expect(html('[![badge](/b.svg)](https://x.com)')).toBe('<a href="https://x.com"><img src="/b.svg" alt="badge"></a>');
    expect(html('[see ![badge](/b.svg) **it**](/x)')).toBe(
      '<p><a href="/x">see <img src="/b.svg" alt="badge"> <strong>it</strong></a></p>'
    );
  });

  it.each([
    [`![a](/i.png 'T')`, 'T'],
    ['![a](/i.png (T))', 'T'],
    ['![a](</i b.png> "T")', 'T'],
    ['![a](/i.png "a \\"b\\" &amp; **c**")', 'a "b" & **c**'],
    ['![a](/i.png "")', null],
    ['![a](/i.png T)', null],
  ])('reads the title of %s', (markdown, title) => {
    expect((parse(markdown).doc.content![0] as any).attrs.title).toBe(title);
  });

  it.each(['javascript:alert(1)', 'data:image/svg+xml,x', 'java&#115;cript:alert(1)', ''])('shows the alt text for the src %s', src => {
    expect(html(`![alt](${src})`)).toBe('<p>alt</p>');
  });

  it('stays literal text in a document for a field', () => {
    const { doc, unsupported } = parse('See ![a **b**](/i.png "T") here', { target: 'field' });
    expect(renderRichTextToHtml(doc)).toBe('<p>See ![a **b**](/i.png "T") here</p>');
    expect(unsupported).toEqual([]);
  });
});

describe('line breaks', () => {
  it.each([
    ['two trailing spaces', 'one  \ntwo'],
    ['a trailing backslash', 'one\\\ntwo'],
    ['<br>', 'one<br>two'],
    ['<br />', 'one<BR />two'],
  ])('breaks at %s', (_label, markdown) => {
    expect(html(markdown)).toBe('<p>one<br>two</p>');
  });

  it('breaks inside marks, list items and quotes', () => {
    expect(html('**one  \ntwo**')).toBe('<p><strong>one<br>two</strong></p>');
    expect(html('- one  \n  two')).toBe('<ul><li><p>one<br>two</p></li></ul>');
    expect(html('> one  \n> two')).toBe('<blockquote><p>one<br>two</p></blockquote>');
  });

  it('does not break at the end of a paragraph, after an escaped backslash, or in code', () => {
    expect(html('one  \n\ntwo  ')).toBe('<p>one</p><p>two</p>');
    expect(html('one\\\\\ntwo')).toBe('<p>one\\ two</p>');
    expect(html('`one  \ntwo`')).toBe('<p><code>one two</code></p>');
  });

  it('becomes a space in a document for a field', () => {
    expect(renderRichTextToHtml(parse('one  \ntwo<br>three', { target: 'field' }).doc)).toBe('<p>one two three</p>');
  });
});

describe('tables', () => {
  it('parses a header row, alignment and inline content', () => {
    expect(html('| Name | Price |\n| :-: | --: |\n| **Tea** | ![2](/2.png) |')).toBe(
      '<table><thead><tr><th align="center">Name</th><th align="right">Price</th></tr></thead>' +
        '<tbody><tr><td align="center"><strong>Tea</strong></td><td align="right"><img src="/2.png" alt="2"></td></tr></tbody></table>'
    );
  });

  it('puts the text of a cell in a paragraph, as the editor stores it', () => {
    expect((parse('| a |\n| :- |\n| |').doc.content![0] as any).content).toEqual([
      {
        type: 'tableRow',
        content: [
          { type: 'tableHeader', attrs: { align: 'left' }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] },
        ],
      },
      { type: 'tableRow', content: [{ type: 'tableCell', attrs: { align: 'left' }, content: [] }] },
    ]);
  });

  it('does not need the outer pipes, or rows', () => {
    expect(html('a | b\n- | -')).toBe('<table><thead><tr><th>a</th><th>b</th></tr></thead></table>');
  });

  it('fills up a short row and cuts a long one', () => {
    expect(html('|a|b|\n|-|-|\n|1|\n|1|2|3|')).toContain('<tr><td>1</td><td></td></tr><tr><td>1</td><td>2</td></tr>');
  });

  it('reads an escaped pipe as text, in code too', () => {
    expect(html('| a \\| b | `x \\| y` |\n| - | - |')).toContain('<th>a | b</th><th><code>x | y</code></th>');
  });

  it('interrupts a paragraph, and ends at a blank line or another block', () => {
    const table = '<table><thead><tr><th>a</th></tr></thead><tbody><tr><td>b</td></tr></tbody></table>';
    expect(html('Text\n| a |\n| - |\n| b |\n\nMore')).toBe(`<p>Text</p>${table}<p>More</p>`);
    expect(html('| a |\n| - |\n| b |\n# T')).toBe(`${table}<h1>T</h1>`);
  });

  it.each(['| not a table |', '| a | b |\n| - |', 'a | b\nc | d'])('leaves %j a paragraph', markdown => {
    expect(html(markdown)).toMatch(/^<p>[^<]*<\/p>$/);
  });

  it('leaves a line with a pipe over --- a heading', () => {
    expect(html('a | b\n---')).toBe('<h2>a | b</h2>');
  });
});

describe('repeated text', () => {
  it('keeps a paragraph that repeats the heading before it', () => {
    expect(html('# Title\n\nTitle')).toBe('<h1>Title</h1><p>Title</p>');
  });
});

describe('href sanitization', () => {
  const href = (url: string) => (parse(`[x](${url})`).doc.content![0] as any).content[0].marks[0].attrs.href;

  it.each([
    ['javascript:alert(1)', ''],
    ['data:text/html,x', ''],
    ['<java\tscript:alert(1)>', ''],
  ])('%s is emptied', (input, expected) => {
    expect(href(input)).toBe(expected);
  });

  it.each([
    ['https://example.com', 'https://example.com'],
    ['mailto:a@b.com', 'mailto:a@b.com'],
    ['tel:+123', 'tel:+123'],
    ['/relative', '/relative'],
  ])('%s survives', (input, expected) => {
    expect(href(input)).toBe(expected);
  });

  it('strips angle brackets around a destination', () => {
    expect(href('</a b>')).toBe('/a b');
  });
});

describe('blockquotes', () => {
  it('parses a blockquote', () => {
    expect(html('> quoted')).toBe('<blockquote><p>quoted</p></blockquote>');
  });

  it('joins consecutive quoted lines into one paragraph', () => {
    expect(html('> one\n> two')).toBe('<blockquote><p>one two</p></blockquote>');
  });

  it('keeps blocks inside a blockquote', () => {
    expect(html('> # T\n>\n> - a')).toBe('<blockquote><h1>T</h1><ul><li><p>a</p></li></ul></blockquote>');
  });

  it('continues a quoted paragraph lazily', () => {
    expect(html('> one\ntwo')).toBe('<blockquote><p>one two</p></blockquote>');
  });

  it('ends at a blank line', () => {
    expect(html('> one\n\ntwo')).toBe('<blockquote><p>one</p></blockquote><p>two</p>');
  });

  it('nests', () => {
    expect(html('> > deep')).toBe('<blockquote><blockquote><p>deep</p></blockquote></blockquote>');
  });
});

describe('thematic breaks', () => {
  it.each(['---', '***', '___', '- - -', '* * *'])('parses %s', marker => {
    expect(html(`a\n\n${marker}\n\nb`)).toBe('<p>a</p><hr><p>b</p>');
  });

  it('interrupts a paragraph', () => {
    expect(html('a\n***')).toBe('<p>a</p><hr>');
  });

  it('still reads --- under a paragraph as a setext heading', () => {
    expect(html('a\n---')).toBe('<h2>a</h2>');
  });

  it('ends a list', () => {
    expect(html('- a\n* * *')).toBe('<ul><li><p>a</p></li></ul><hr>');
  });
});

describe('unsupported policy, in a document for a field', () => {
  const field = (markdown: string, unsupported?: 'skip' | 'throw') => parse(markdown, { target: 'field', unsupported });
  const table = '| a | b |\n|---|---|\n| c | d |';

  it('unwraps a table by default, keeping each row as a paragraph', () => {
    const { doc, unsupported } = field(table);

    expect(renderRichTextToHtml(doc)).toBe('<p>a b</p><p>c d</p>');
    expect(unsupported).toEqual([{ element: 'table', action: 'unwrapped', count: 1 }]);
  });

  it('skips a table with skip', () => {
    const { doc, unsupported } = field(table, 'skip');

    expect(renderRichTextToHtml(doc)).toBe('');
    expect(unsupported).toEqual([{ element: 'table', action: 'skipped', count: 1 }]);
  });

  it('throws with throw', () => {
    expect(() => field(table, 'throw')).toThrow(RichTextParseError);
  });

  it('does not treat a lone pipe row as a table', () => {
    expect(field('| not a table |').unsupported).toEqual([]);
  });

  it('counts repeated occurrences', () => {
    expect(field(`${table}\n\n${table}`).unsupported[0].count).toBe(2);
  });

  it('is empty for fully representable input', () => {
    expect(field('# T\n\ntext\n\n- a\n\n> q\n\n---\n\n```\nx\n```').unsupported).toEqual([]);
  });
});

describe('warnings', () => {
  const table = '| a | b |\n|---|---|\n| c | d |';

  it('warns once per unsupported construct per parse', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    parse(`${table}\n\n${table}`, { target: 'field' });

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('is silent in production', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      parse(table, { target: 'field' });
      expect(warn).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});

describe('renders back through the renderer', () => {
  it('handles a full document', () => {
    const markdown = [
      '# Title',
      '',
      'Some **bold** and *italic* text with a [link](/x).',
      '',
      '- one',
      '- two',
      '',
      '```ts',
      'const x = 1;',
      '```',
    ].join('\n');

    expect(html(markdown)).toBe(
      '<h1>Title</h1>' +
        '<p>Some <strong>bold</strong> and <em>italic</em> text with a <a href="/x">link</a>.</p>' +
        '<ul><li><p>one</p></li><li><p>two</p></li></ul>' +
        '<pre><code class="language-ts">const x = 1;</code></pre>'
    );
  });
});

describe('escapes and delimiters', () => {
  const first = (markdown: string) => (parse(markdown).doc.content?.[0] as any)?.content?.[0];

  it('resolves escaped brackets in an alt', () => {
    expect(html('![x \\] y \\[](/a.png)')).toBe('<img src="/a.png" alt="x ] y [">');
  });

  it('takes an address in angle brackets whole', () => {
    expect(first('[x](</a \\<b\\> \\\\ (c>)').marks[0].attrs.href).toBe('/a <b> \\ (c');
  });

  it('still refuses an unsafe address that is escaped or in angle brackets', () => {
    for (const markdown of [
      '[x](javascript\\:alert)',
      '[x](<javascript:alert(1)>)',
      '[x](<java\\script\\:alert(1)>)',
      '[x](javascript&#58;alert)',
    ]) {
      expect(html(markdown)).not.toContain('javascript:');
    }
  });

  it('takes the first word of a target that is not valid', () => {
    expect(html('[x](/a b)')).toBe('<p><a href="/a">x</a></p>');
    expect(html('![x](/a.png "say "hi"")')).toBe('<img src="/a.png" alt="x" title="say &quot;hi&quot;">');
  });

  it('strips the space around a code span once, and never code of spaces only', () => {
    expect(first('`` `a` ``').text).toBe('`a`');
    expect(first('`  a  `').text).toBe(' a ');
    expect(first('`  `').text).toBe('  ');
  });

  it('keeps an unclosed run of backticks as text', () => {
    expect(html('a ``b` c')).toBe('<p>a ``b` c</p>');
  });

  it('stays fast on input made to be slow', () => {
    const started = performance.now();
    for (const markdown of [
      '`'.repeat(20_000),
      '[x](/a "'.repeat(500),
      `[x](${'('.repeat(20_000)}`,
      `# ${' #'.repeat(2_000)}x`,
      `\`${' '.repeat(5_000)}`,
    ]) {
      parse(markdown);
    }
    expect(performance.now() - started).toBeLessThan(2_000);
  });
});
