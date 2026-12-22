import { getSchema } from '@tiptap/core';
import { Blockquote } from '@tiptap/extension-blockquote';
import { Bold } from '@tiptap/extension-bold';
import { BulletList } from '@tiptap/extension-bullet-list';
import { Code } from '@tiptap/extension-code';
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight';
import { Document } from '@tiptap/extension-document';
import { HardBreak } from '@tiptap/extension-hard-break';
import { Heading } from '@tiptap/extension-heading';
import { History } from '@tiptap/extension-history';
import { HorizontalRule } from '@tiptap/extension-horizontal-rule';
import { Image } from '@tiptap/extension-image';
import { Italic } from '@tiptap/extension-italic';
import { Link } from '@tiptap/extension-link';
import { ListItem } from '@tiptap/extension-list-item';
import { OrderedList } from '@tiptap/extension-ordered-list';
import { Paragraph } from '@tiptap/extension-paragraph';
import { Strike } from '@tiptap/extension-strike';
import { TableKit } from '@tiptap/extension-table';
import { Text } from '@tiptap/extension-text';
import { Underline } from '@tiptap/extension-underline';
import { generateHTML } from '@tiptap/html';
import { describe, expect, it, vi } from 'vitest';

import { parseHtmlToRichText } from './html-parser/index.js';
import { parseMarkdownToRichText } from './markdown-parser/index.js';
import type { LocalessRichTextDocument } from './model.js';
import { renderRichTextToHtml } from './render-html.js';
import { richTextFixtures } from './test-utils/index.js';

/** Mirrors the Localess Studio editor's extension list. What it adds to the image and the table does not change what they hold. */
const CMS_EXTENSIONS = [
  Document,
  Text,
  Paragraph,
  Heading.configure({ levels: [1, 2, 3, 4, 5, 6] }),
  Bold,
  Italic,
  Strike,
  Underline,
  History,
  ListItem,
  OrderedList,
  BulletList,
  Code,
  CodeBlockLowlight,
  Blockquote,
  HorizontalRule,
  Link,
  HardBreak,
  Image.configure({ inline: true }),
  TableKit,
];

describe('byte parity with TipTap generateHTML', () => {
  for (const fixture of richTextFixtures.filter(f => f.parity)) {
    it(fixture.title, () => {
      expect(renderRichTextToHtml(fixture.input)).toBe(generateHTML(fixture.input as any, CMS_EXTENSIONS));
    });
  }
});

describe('documents of the parsers in the editor', () => {
  // The editor allows no other mark next to `code`, but keeps those a document has: a link around code is worth keeping.
  const schema = getSchema([...CMS_EXTENSIONS.filter(extension => extension !== Code), Code.extend({ excludes: '' })]);

  /** What the editor's schema does not allow in the documents, by source. */
  const invalid = (sources: string[], parse: (source: string) => { doc: LocalessRichTextDocument }) =>
    sources.flatMap(source => {
      const { doc } = parse(source);
      if (!doc.content?.length) return [];
      try {
        schema.nodeFromJSON(doc).check();
        return [];
      } catch (error) {
        return [`${source} → ${(error as Error).message}`];
      }
    });

  it('are valid for what Markdown nests in each other', () => {
    const prefixes = ['', '- ', '3. ', '> ', '# '];
    const blocks = [
      '',
      'a',
      '# a',
      '---',
      '```\na\n```',
      '    a',
      '| a | ![b](/b.png) |\n| - | :-: |\n| c<br>d | |\n| e |',
      '![a](/a.png)',
      '[![a](/a.png)](/b)  \n**c<br>![d](/d.png)**',
      '**a __b__ `c`** [d [e](/e)](/d)',
      '<br>',
      '**<br>**',
      '``` ```',
      '&#0;',
      '[](/a)',
    ];
    const indent = (prefix: string, block: string) =>
      block
        .split('\n')
        .map((line, index) => (index === 0 || prefix === '> ' ? prefix : ' '.repeat(prefix.length)) + line)
        .join('\n');
    const nested = prefixes.flatMap(outer => prefixes.flatMap(inner => blocks.map(block => indent(outer, indent(inner, block)))));
    const sources = [...nested, ...nested.map(source => `- a\n${source}\n\n  b`)];

    expect(invalid(sources, parseMarkdownToRichText)).toEqual([]);
  });

  it('are valid for any element of HTML in any other', () => {
    const tags = [
      'p',
      'h1',
      'ul',
      'ol',
      'li',
      'blockquote',
      'pre',
      'code',
      'b',
      'a',
      'div',
      'figure',
      'table',
      'tbody',
      'tr',
      'td',
      'th',
      'caption',
    ];
    const contents = ['', ' ', 'x', '<br>', '<hr>', '<img src="/a.png">', '&#0;', '<p></p>'];
    const wrap = (tag: string, content: string) => `<${tag}>${content}</${tag}>`;
    const pairs = tags.flatMap(outer => tags.flatMap(inner => contents.map(content => wrap(outer, wrap(inner, content)))));
    const triples = tags.flatMap(first =>
      tags.flatMap(second => tags.map(third => wrap(first, `a${wrap(second, `b${wrap(third, 'c')}d`)}<${third}>e`)))
    );

    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(invalid([...pairs, ...triples], parseHtmlToRichText)).toEqual([]);
    vi.restoreAllMocks();
  });
});
