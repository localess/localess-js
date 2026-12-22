import type { LocalessRichTextAttributes, LocalessRichTextInput } from '../model.js';

export interface RichTextFixture {
  title: string;
  input: LocalessRichTextInput;
  expected: string;
  parity: boolean;
}

const doc = (...content: any[]): any => ({ type: 'doc', content });
const p = (...content: any[]): any => ({ type: 'paragraph', content });
const t = (text: string, marks?: any[]): any => ({ type: 'text', text, ...(marks ? { marks } : {}) });
const li = (...content: any[]): any => ({ type: 'listItem', content });
const link = { type: 'link', attrs: { href: 'https://example.com', target: '_blank', rel: 'noopener noreferrer nofollow', class: null } };

/**
 * Shared correctness corpus. Every renderer in every framework package must
 * produce exactly these strings (DOM-roundtrip-normalized where the framework
 * renders through a real DOM). `parity: true` fixtures are additionally
 * asserted byte-identical to TipTap's `generateHTML`.
 */
export const richTextFixtures: RichTextFixture[] = [
  { title: 'empty doc', input: doc(), expected: '', parity: true },
  { title: 'null input', input: null, expected: '', parity: false },
  { title: 'plain paragraph', input: doc(p(t('Hello world'))), expected: '<p>Hello world</p>', parity: true },
  { title: 'two paragraphs', input: doc(p(t('One')), p(t('Two'))), expected: '<p>One</p><p>Two</p>', parity: true },
  {
    title: 'all six heading levels',
    input: doc(...[1, 2, 3, 4, 5, 6].map(level => ({ type: 'heading', attrs: { level }, content: [t(`H${level}`)] }))),
    expected: '<h1>H1</h1><h2>H2</h2><h3>H3</h3><h4>H4</h4><h5>H5</h5><h6>H6</h6>',
    parity: true,
  },
  {
    title: 'invalid heading level falls back to h1',
    input: doc({ type: 'heading', attrs: { level: 9 }, content: [t('Big')] }),
    expected: '<h1>Big</h1>',
    parity: true,
  },
  {
    title: 'every simple mark',
    input: doc(
      p(
        t('b', [{ type: 'bold' }]),
        t('i', [{ type: 'italic' }]),
        t('s', [{ type: 'strike' }]),
        t('u', [{ type: 'underline' }]),
        t('c', [{ type: 'code' }])
      )
    ),
    expected: '<p><strong>b</strong><em>i</em><s>s</s><u>u</u><code>c</code></p>',
    parity: true,
  },
  {
    title: 'nested marks fold with marks[0] outermost',
    input: doc(p(t('x', [{ type: 'bold' }, { type: 'italic' }]))),
    expected: '<p><strong><em>x</em></strong></p>',
    parity: true,
  },
  {
    title: 'adjacent nodes sharing an outer mark merge into one wrapper',
    input: doc(p(t('a', [{ type: 'bold' }]), t('b', [{ type: 'bold' }, { type: 'italic' }]))),
    expected: '<p><strong>a<em>b</em></strong></p>',
    parity: true,
  },
  {
    title: 'bullet list with paragraphs in items',
    input: doc({ type: 'bulletList', content: [li(p(t('One'))), li(p(t('Two')))] }),
    expected: '<ul><li><p>One</p></li><li><p>Two</p></li></ul>',
    parity: true,
  },
  {
    title: 'ordered list omits start=1',
    input: doc({ type: 'orderedList', attrs: { start: 1 }, content: [li(p(t('One')))] }),
    expected: '<ol><li><p>One</p></li></ol>',
    parity: true,
  },
  {
    title: 'ordered list emits start=3',
    input: doc({ type: 'orderedList', attrs: { start: 3 }, content: [li(p(t('Three')))] }),
    expected: '<ol start="3"><li><p>Three</p></li></ol>',
    parity: true,
  },
  {
    title: 'nested bullet list inside a list item',
    input: doc({
      type: 'bulletList',
      content: [li(p(t('Outer')), { type: 'bulletList', content: [li(p(t('Inner')))] })],
    }),
    expected: '<ul><li><p>Outer</p><ul><li><p>Inner</p></li></ul></li></ul>',
    parity: true,
  },
  {
    title: 'code block without language',
    input: doc({ type: 'codeBlock', attrs: { language: null }, content: [t('const x = 1;')] }),
    expected: '<pre><code>const x = 1;</code></pre>',
    parity: true,
  },
  {
    title: 'code block with language class',
    input: doc({ type: 'codeBlock', attrs: { language: 'js' }, content: [t('const x = 1;')] }),
    expected: '<pre><code class="language-js">const x = 1;</code></pre>',
    parity: true,
  },
  {
    title: 'link with editor-default attrs',
    input: doc(p(t('Visit', [link]))),
    expected: '<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com">Visit</a></p>',
    parity: true,
  },
  {
    title: 'link spanning differently-marked text renders one anchor',
    input: doc(p(t('go ', [link]), t('bold', [link, { type: 'bold' }]), t(' now', [link]))),
    expected: '<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com">go <strong>bold</strong> now</a></p>',
    parity: true,
  },
  {
    title: 'text escaping of angle brackets and ampersands',
    input: doc(p(t('a < b & c > d'))),
    expected: '<p>a &lt; b &amp; c &gt; d</p>',
    parity: true,
  },
  {
    title: 'a link with a javascript: href renders as its text (intentionally stricter than TipTap)',
    input: doc(p(t('x', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }]))),
    expected: '<p>x</p>',
    parity: false,
  },
  {
    title: 'unknown node types are skipped',
    input: doc({ type: 'schema', attrs: { data: {} } }, p(t('kept'))),
    expected: '<p>kept</p>',
    parity: false,
  },
  {
    title: 'blockquote with marked text',
    input: doc({ type: 'blockquote', content: [p(t('Quoted ')), p(t('bold', [{ type: 'bold' }]))] }),
    expected: '<blockquote><p>Quoted </p><p><strong>bold</strong></p></blockquote>',
    parity: true,
  },
  {
    title: 'blockquote containing a list',
    input: doc({ type: 'blockquote', content: [{ type: 'bulletList', content: [li(p(t('One')))] }] }),
    expected: '<blockquote><ul><li><p>One</p></li></ul></blockquote>',
    parity: true,
  },
  {
    title: 'horizontal rule between paragraphs',
    input: doc(p(t('Above')), { type: 'horizontalRule' }, p(t('Below'))),
    expected: '<p>Above</p><hr><p>Below</p>',
    parity: true,
  },
  {
    // A full realistic document exercising every node and mark kind together — modeled on a real
    // Localess Studio editor page, extended with a link and combined marks on one text node
    // (neither present in the original page) so every kind in model.ts appears at least once.
    title: 'realistic document exercising every node and mark kind together',
    input: doc(
      { type: 'heading', attrs: { level: 1 }, content: [t('H1')] },
      { type: 'heading', attrs: { level: 2 }, content: [t('H2')] },
      { type: 'heading', attrs: { level: 3 }, content: [t('H3')] },
      { type: 'heading', attrs: { level: 4 }, content: [t('H4')] },
      { type: 'heading', attrs: { level: 5 }, content: [t('H5')] },
      { type: 'heading', attrs: { level: 6 }, content: [t('H6')] },
      p(t('paragraph')),
      p(t('Bold', [{ type: 'bold' }])),
      p(t('Italic', [{ type: 'italic' }])),
      p(t('Strike', [{ type: 'strike' }])),
      p(t('Underline', [{ type: 'underline' }])),
      p(t('Code is Here', [{ type: 'code' }])),
      p(t('Bold Italic', [{ type: 'bold' }, { type: 'italic' }])),
      p(t('Visit', [link])),
      p(),
      p(t('Ordered List')),
      { type: 'orderedList', attrs: { start: 1 }, content: [li(p(t('First'))), li(p(t('Second')))] },
      p(t('Bullet List')),
      { type: 'bulletList', content: [li(p(t('First'))), li(p(t('Second')))] },
      { type: 'codeBlock', attrs: { language: null }, content: [t('This is Code Block')] },
      { type: 'codeBlock', attrs: { language: 'typescript' }, content: [t('const x: number = 1;')] },
      { type: 'blockquote', content: [p(t('Quote'))] },
      { type: 'horizontalRule' }
    ),
    expected:
      '<h1>H1</h1><h2>H2</h2><h3>H3</h3><h4>H4</h4><h5>H5</h5><h6>H6</h6><p>paragraph</p><p><strong>Bold</strong></p><p><em>Italic</em></p><p><s>Strike</s></p><p><u>Underline</u></p><p><code>Code is Here</code></p><p><strong><em>Bold Italic</em></strong></p><p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com">Visit</a></p><p></p><p>Ordered List</p><ol><li><p>First</p></li><li><p>Second</p></li></ol><p>Bullet List</p><ul><li><p>First</p></li><li><p>Second</p></li></ul><pre><code>This is Code Block</code></pre><pre><code class="language-typescript">const x: number = 1;</code></pre><blockquote><p>Quote</p></blockquote><hr>',
    parity: true,
  },
];

/** One `attributes` option, rendered over a document. Every Localess renderer must produce exactly `expected`. */
export interface RichTextAttributesFixture {
  title: string;
  input: LocalessRichTextInput;
  attributes: LocalessRichTextAttributes;
  expected: string;
}

const editorLink = { type: 'link', attrs: { href: '/a', target: '_blank', rel: 'nofollow', class: 'editor' } };

/** The cases of the `attributes` option every Localess renderer must pass. */
export const richTextAttributesFixtures: RichTextAttributesFixture[] = [
  {
    title: 'adds attributes to nodes and marks, at every depth',
    input: doc({
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [p(t('a', [{ type: 'bold' }])), { type: 'bulletList', content: [{ type: 'listItem', content: [p(t('b'))] }] }],
        },
      ],
    }),
    attributes: { bulletList: { class: 'list' }, bold: { class: 'strong', 'data-kind': 'bold' } },
    expected:
      '<ul class="list"><li><p><strong class="strong" data-kind="bold">a</strong></p><ul class="list"><li><p>b</p></li></ul></li></ul>',
  },
  {
    title: "joins the editor's class and keeps its other attributes",
    input: doc(p(t('x', [editorLink]))),
    attributes: { link: { class: 'link' } },
    expected: '<p><a target="_blank" rel="nofollow" href="/a" class="editor link">x</a></p>',
  },
  {
    title: 'replaces an attribute, and leaves out a null or undefined one',
    input: doc(p(t('x', [editorLink]))),
    attributes: { link: { target: undefined, rel: 'noopener', class: null, title: null } },
    expected: '<p><a rel="noopener" href="/a" class="editor">x</a></p>',
  },
  {
    title: 'calls a function with the props of the element',
    input: doc({ type: 'heading', attrs: { level: 2 }, content: [t('Hello '), t('you', [{ type: 'bold' }])] }, p(t('x', [editorLink]))),
    attributes: { heading: ({ level, text }) => ({ id: text, class: `title-${level}` }), link: ({ href }) => ({ 'data-href': href }) },
    expected:
      '<h2 id="Hello you" class="title-2">Hello <strong>you</strong></h2><p><a target="_blank" rel="nofollow" href="/a" class="editor" data-href="/a">x</a></p>',
  },
  {
    title: "adds a heading level's to those of every heading, and lets the level win",
    input: doc({ type: 'heading', attrs: { level: 1 }, content: [t('A')] }, { type: 'heading', attrs: { level: 2 }, content: [t('B')] }),
    attributes: {
      heading: ({ text }) => ({ id: text, class: 'title', lang: 'en' }),
      h1: ({ level }) => ({ class: `big-${level}`, lang: 'de' }),
    },
    expected: '<h1 id="A" class="title big-1" lang="de">A</h1><h2 id="B" class="title" lang="en">B</h2>',
  },
  {
    title: "puts a code block's on the pre, and a rule's on the hr",
    input: doc({ type: 'codeBlock', attrs: { language: 'js' }, content: [t('a')] }, { type: 'horizontalRule' }),
    attributes: { codeBlock: ({ language }) => ({ class: 'code', 'data-language': language }), horizontalRule: { class: 'rule' } },
    expected: '<pre class="code" data-language="js"><code class="language-js">a</code></pre><hr class="rule">',
  },
  {
    title: 'checks the href of a link, and escapes values',
    input: doc(p(t('x', [editorLink]))),
    attributes: { link: { href: 'javascript:alert(1)', title: '"<b>' } },
    expected: '<p><a target="_blank" rel="nofollow" class="editor" title="&quot;&lt;b&gt;">x</a></p>',
  },
];
