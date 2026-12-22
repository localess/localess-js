import MarkdownIt from 'markdown-it';
import { describe, expect, it } from 'vitest';

import { renderRichTextToHtml } from '../render-html.js';
import { parseMarkdownToRichText } from './index.js';

/**
 * Differential test against `markdown-it`, on the supported subset only.
 *
 * The parser does not claim CommonMark compliance, so this compares only
 * constructs the model can represent, and normalizes away formatting
 * `markdown-it` emits that the model deliberately drops (newlines between blocks,
 * `<li>` without a wrapping `<p>`) or writes another way (a cell's alignment).
 *
 * `markdown-it` is a devDependency only; the package still has exactly one
 * production dependency.
 */
const md = new MarkdownIt({ html: false, linkify: false, typographer: false });
// The model keeps an address as it was written; `markdown-it` percent-encodes it.
md.normalizeLink = url => url;

/** Removes differences that are formatting, not meaning. */
function normalize(html: string): string {
  return html
    .replace(/\n/g, ' ')
    .replaceAll('&quot;', '"')
    .replace(/ style="text-align:(\w+)"/g, ' align="$1"')
    .replace(/<li>(?!<p>)([\s\S]*?)<\/li>/g, '<li><p>$1</p></li>')
    .replace(/\s+</g, '<')
    .replace(/>\s+/g, '>')
    .trim();
}

describe('agrees with markdown-it on the supported subset', () => {
  const cases = [
    '# Heading one',
    '## Heading two',
    'A plain paragraph.',
    'Some **bold** text.',
    'Some *italic* text.',
    'Some `code` span.',
    'A [link](https://example.com) inline.',
    '- one\n- two',
    '1. one\n2. two',
    '```\nx = 1\n```',
    '```ts\nconst x = 1;\n```',
    'para one\n\npara two',
    '> quoted',
    '> # T\n>\n> - a',
    '> > deep',
    'a\n\n---\n\nb',
    '* * *',
    'snake_case_name and https://e.com/a_b_c',
    'un*frigging*believable, un_frigging_believable',
    '2 * 3 * 4 and _a snake_case b_',
    '"_quoted_", (*in parentheses*) and _this_.',
    '**bold *and italic***',
    'a*"b"*c and _(d)_e',
    'one  \ntwo',
    'one\\\ntwo',
    'See ![a **b**](/i.png "T") here',
    '[a ![b](/b.png)](/x)',
    'a &lt; b &amp; c',
    '| a | b |\n| :-- | --: |\n| **1** | 2 |',
    'a | b\n:-: | -\n1\n1 | 2 | 3\n\ntext',
    'text\n\n| a \\| b |\n| --- |\n| `c \\| d` |\n> quote',
    'a | b\n---',
    // What the Localess Markdown editor writes for text that would otherwise be read as something else.
    '1\\. x',
    '1\\) x',
    '\\- x\n\\+ y',
    '\\# x',
    '\\---',
    'one\n\\===',
    'a | b\n\\--- | ---',
    '- 1\\. x\n- \\- y',
    '# C#',
    '# C \\#',
    '# C # #',
    '#',
    '[x](</a b>)',
    '[x](</a)b>)',
    '[x](</a(b>)',
    '[x](/a\\)b)',
    '[x](/a_(b))',
    'an ![x](</a b.png> "T")',
    'an ![x](/a.png "say \\"hi\\"")',
    'an ![x](/a.png "a) b")',
    "an ![x](/a.png 'a (b')",
    'wow\\![x](/y)',
    '\\!\\"\\#\\$\\%\\&\\\'\\(\\)\\*\\+\\,\\-\\.\\/\\:\\;\\<\\=\\>\\?\\@\\[\\\\\\]\\^\\_\\`\\{\\|\\}\\~ \\a',
    '``a ` b`` and `` a ` b `` and ` a` and `  `',
    '``` `` ```',
    '``` a ``` b',
    '`` `a` ``',
    'an ``unclosed `run',
    '**a `**` b**',
    '[a `]` b](/x)',
    '| a |\n| --- |\n| [x](/a\\|b) ![c\\|d](/a.png "e\\|f") ``g`\\|h`` |',
  ];

  for (const markdown of cases) {
    it(`matches for ${JSON.stringify(markdown.slice(0, 40))}`, () => {
      const ours = renderRichTextToHtml(parseMarkdownToRichText(markdown).doc);

      expect(normalize(ours)).toBe(normalize(md.render(markdown)));
    });
  }
});

describe('documented divergences', () => {
  it('has no paragraph around an image on its own', () => {
    expect(renderRichTextToHtml(parseMarkdownToRichText('![a](/a.png)').doc)).toBe('<img src="/a.png" alt="a">');
    expect(normalize(md.render('![a](/a.png)'))).toBe('<p><img src="/a.png" alt="a"></p>');
  });

  it('drops a link title that markdown-it keeps', () => {
    const ours = renderRichTextToHtml(parseMarkdownToRichText('[x](/a "T")').doc);

    expect(ours).toBe('<p><a href="/a">x</a></p>');
    expect(md.render('[x](/a "T")')).toContain('title="T"');
  });

  it('renders strike, which markdown-it emits as <s> too', () => {
    const ours = renderRichTextToHtml(parseMarkdownToRichText('~~gone~~').doc);

    expect(normalize(ours)).toBe(normalize(md.render('~~gone~~')));
  });
});
