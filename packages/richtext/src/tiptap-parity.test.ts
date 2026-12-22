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
import { describe, expect, it } from 'vitest';

import { parseHtmlToRichText } from './html-parser/index.js';
import { parseMarkdownToRichText } from './markdown-parser/index.js';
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
  const schema = getSchema(CMS_EXTENSIONS);
  const check = (doc: unknown) => schema.nodeFromJSON(doc).check();
  const table = '<table><tr><td>a</td></tr></table>';

  it.each([
    '![a](/a.png)',
    '- ![a](/a.png)',
    '> ![a](/a.png)',
    '# ![a](/a.png) b',
    '[![a](/a.png)](/b)  \n**c<br>![d](/d.png)**',
    '| a | ![b](/b.png) |\n| - | :-: |\n| c<br>d | |\n| e |',
    '- a\n\n  | b |\n  | - |',
  ])('accepts what Markdown gives for %j', markdown => {
    expect(() => check(parseMarkdownToRichText(markdown).doc)).not.toThrow();
  });

  it.each([
    '<img src="/a.png">',
    '<ul><li><img src="/a.png"></li></ul>',
    '<div><img src="/a.png"><h2>a<img src="/b.png"></h2></div>',
    '<table><tr><td></td><th> </th><td><br></td><td><img src="/a.png"></td><td><h2>a</h2>b</td><td><p></p></td></tr></table>',
    `<p>a</p><table></table><p>b${table}`,
    `<table><caption>a</caption><tr></tr><tr><td colspan="2">${table}</td></tr><td>b</td></table>`,
    `<blockquote>${table}</blockquote><b>${table}</b>`,
    '<pre>a<br><img src="/a.png">b</pre>',
  ])('accepts what HTML gives for %s', html => {
    expect(() => check(parseHtmlToRichText(html).doc)).not.toThrow();
  });
});
