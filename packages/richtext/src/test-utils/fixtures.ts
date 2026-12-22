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
const img = (attrs: object, marks?: any[]): any => ({ type: 'image', attrs, ...(marks ? { marks } : {}) });
const br = (marks?: any[]): any => ({ type: 'hardBreak', ...(marks ? { marks } : {}) });
const row = (...content: any[]): any => ({ type: 'tableRow', content });
const th = (attrs: object | undefined, ...content: any[]): any => ({ type: 'tableHeader', ...(attrs ? { attrs } : {}), content });
const td = (attrs: object | undefined, ...content: any[]): any => ({ type: 'tableCell', ...(attrs ? { attrs } : {}), content });
const table = (...content: any[]): any => ({ type: 'table', content });
const plainLink = { type: 'link', attrs: { href: '/a', target: null, rel: null, class: null } };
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
  {
    title: 'an image that is a block, with a title',
    input: doc(p(t('Above')), img({ src: '/a.png', alt: 'A', title: 'T' })),
    expected: '<p>Above</p><img src="/a.png" alt="A" title="T">',
    parity: true,
  },
  {
    title: 'an image alone in its paragraph, as the editor stores it, has no paragraph around it',
    input: doc(
      p(img({ src: '/a.png', alt: 'A' }, [plainLink])),
      { type: 'blockquote', content: [p(img({ src: '/b.png', alt: 'B' })), p(t('b'))] },
      { type: 'heading', attrs: { level: 2 }, content: [img({ src: '/c.png', alt: 'C' })] },
      p(img({ src: '', alt: 'D' })),
      p(img({ src: '' }))
    ),
    expected:
      '<a href="/a"><img src="/a.png" alt="A"></a><blockquote><img src="/b.png" alt="B"><p>b</p></blockquote>' +
      '<h2><img src="/c.png" alt="C"></h2><p>D</p>',
    parity: false,
  },
  {
    title: 'a list item that starts with an empty paragraph shows the block after it, and an empty one stays',
    input: doc({
      type: 'bulletList',
      content: [
        li(p(), { type: 'heading', attrs: { level: 2 }, content: [t('a')] }),
        li({ type: 'paragraph' }, { type: 'bulletList', content: [li(p(t('b')))] }),
        li(p()),
        li(p(), p(t('c'))),
      ],
    }),
    expected: '<ul><li><h2>a</h2></li><li><ul><li><p>b</p></li></ul></li><li><p></p></li><li><p></p><p>c</p></li></ul>',
    parity: false,
  },
  {
    title: 'an image and a line break within text',
    input: doc(p(t('one '), img({ src: '/a.png', alt: 'A' }), br(), t('two'))),
    expected: '<p>one <img src="/a.png" alt="A"><br>two</p>',
    parity: true,
  },
  {
    title: 'an image without alt gets an empty one, for screen readers to skip it',
    input: doc(img({ src: '/a.png', alt: null, title: null })),
    expected: '<img src="/a.png" alt="">',
    parity: false,
  },
  {
    title: 'one link around text, an image and a line break',
    input: doc(p(t('go ', [plainLink]), img({ src: '/a.png', alt: 'A' }, [plainLink]), br([plainLink]), t('now', [plainLink]), t('.'))),
    expected: '<p><a href="/a">go <img src="/a.png" alt="A"><br>now</a>.</p>',
    parity: true,
  },
  {
    title: 'an image whose src is refused renders as its alt text, marks kept',
    input: doc(
      img({ src: 'javascript:alert(1)', alt: 'A' }, [plainLink]),
      p(t('x '), img({ src: 'data:image/png,x', alt: '<B>' })),
      img({ src: '' })
    ),
    expected: '<p><a href="/a">A</a></p><p>x &lt;B&gt;</p>',
    parity: false,
  },
  {
    title: 'a table with a header row, alignment and marks',
    input: doc(
      table(
        row(th(undefined, p(t('Name'))), th({ align: 'right' }, p(t('Price')))),
        row(td(undefined, p(t('Tea', [{ type: 'bold' }]))), td({ align: 'right' }, p(t('2')))),
        row(td(undefined, p()), td({ align: 'right' }, p(t('3'), br(), t('4'))))
      )
    ),
    expected:
      '<table><thead><tr><th>Name</th><th align="right">Price</th></tr></thead>' +
      '<tbody><tr><td><strong>Tea</strong></td><td align="right">2</td></tr><tr><td></td><td align="right">3<br>4</td></tr></tbody></table>',
    parity: false,
  },
  {
    title: 'a table without a header row, with a header column, spans and blocks in a cell',
    input: doc(
      table(
        row(th({ rowspan: 2, colspan: 1 }, p(t('H'))), td({ colspan: 2, align: 'diagonal' }, p(t('a')), p(t('b')))),
        row(
          td({ align: 'left' }, { type: 'bulletList', content: [li(p(t('c')))] }),
          td({ align: 'center' }, p(img({ src: '/a.png', alt: 'A' })), p(t('d')))
        )
      )
    ),
    expected:
      '<table><tbody><tr><th rowspan="2">H</th><td colspan="2"><p>a</p><p>b</p></td></tr>' +
      '<tr><td align="left"><ul><li><p>c</p></li></ul></td><td align="center"><img src="/a.png" alt="A"><p>d</p></td></tr></tbody></table>',
    parity: false,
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
  {
    title: 'adds attributes to every part of a table, but its thead and tbody',
    input: doc(table(row(th({ align: 'right' }, p(t('a')))), row(td({ align: 'right' }, p(t('b')))))),
    attributes: {
      table: { class: 'table' },
      tableRow: { class: 'row' },
      tableHeader: { scope: 'col' },
      tableCell: ({ align }) => ({ align: null, class: `to-${align}` }),
    },
    expected:
      '<table class="table"><thead><tr class="row"><th align="right" scope="col">a</th></tr></thead>' +
      '<tbody><tr class="row"><td class="to-right">b</td></tr></tbody></table>',
  },
  {
    title: 'adds attributes to an image and a line break, and checks the src of an image',
    input: doc(p(img({ src: '/a.png', alt: 'A' }), br())),
    attributes: { image: ({ alt }) => ({ loading: 'lazy', src: 'javascript:alert(1)', 'data-alt': alt }), hardBreak: { class: 'break' } },
    expected: '<p><img alt="A" loading="lazy" data-alt="A"><br class="break"></p>',
  },
];

/** The `assetLink` the {@link richTextAssetFixtures} expect. */
export const richTextAssetLink = (asset: { uri: string }) => `https://localess.test/assets/${asset.uri}`;

const asset = (uri: unknown): any => ({ kind: 'asset', uri });

/** Images that show an asset of the space, to render with {@link richTextAssetLink}. */
export const richTextAssetFixtures: Omit<RichTextFixture, 'parity'>[] = [
  {
    title: 'an image of an asset gets its address, at every depth',
    input: doc(
      img({ asset: asset('one'), alt: 'One', title: 'T' }),
      p(t('a '), img({ asset: asset('two'), src: null, alt: 'Two' }, [plainLink])),
      table(row(td(undefined, p(img({ asset: asset('three') })))))
    ),
    expected:
      '<img src="https://localess.test/assets/one" alt="One" title="T">' +
      '<p>a <a href="/a"><img src="https://localess.test/assets/two" alt="Two"></a></p>' +
      '<table><tbody><tr><td><img src="https://localess.test/assets/three" alt=""></td></tr></tbody></table>',
  },
  {
    title: 'the asset of an image goes before its src',
    input: doc(p(img({ asset: asset('one'), src: '/old.png', alt: 'A' }))),
    expected: '<img src="https://localess.test/assets/one" alt="A">',
  },
  {
    title: 'an image with an empty asset uses its src, and without one its alt text',
    input: doc(
      p(img({ asset: asset(null), src: '/a.png', alt: 'A' }), img({ asset: null, src: '/b.png' }), img({ asset: asset(''), alt: 'C' }))
    ),
    expected: '<p><img src="/a.png" alt="A"><img src="/b.png" alt="">C</p>',
  },
];
