import {
  richTextAssetFixtures,
  richTextAssetLink,
  richTextAttributesFixtures,
  richTextFixtures,
  richTextMarkdownAttributesFixtures,
  richTextMarkdownFixtures,
} from '@localess/richtext/test-utils';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { localessInit } from './client.js';
import { LocalessRichText } from './components/localess-rich-text.js';
import {
  type LocalessReactRichTextAttributes,
  type LocalessReactRichTextComponentProps,
  type LocalessReactRichTextComponents,
  renderRichText,
  sanitizeUrl,
} from './richtext.js';

/**
 * React writes a void element as `<hr/>` and `colspan` as `colSpan`, and preloads images; the fixtures use the HTML form.
 */
const toHtml = (markup: string) =>
  markup
    .replace(/<link rel="preload"[^>]*>/g, '')
    .replace(/<(hr|br|img)([^>]*)\/>/g, '<$1$2>')
    .replace(/ (col|row)Span=/g, ' $1span=');

describe('renderRichText fixture parity', () => {
  for (const fixture of [...richTextFixtures, ...richTextMarkdownFixtures]) {
    it(fixture.title, () => {
      expect(toHtml(renderToStaticMarkup(<>{renderRichText(fixture.input)}</>))).toBe(fixture.expected);
    });
  }
});

describe('renderRichText malformed content', () => {
  it('skips entries that are not nodes, and renders a text node without text as empty', () => {
    const input = {
      type: 'doc',
      content: [
        null,
        { type: 'paragraph', content: [null, { type: 'text' }, { type: 'text', text: 'a', marks: [null, { type: 'bold' }] }] },
        { type: 'paragraph', content: 'x' },
      ],
    } as any;
    expect(renderToStaticMarkup(<>{renderRichText(input)}</>)).toBe('<p><strong>a</strong></p><p></p>');
    expect(renderToStaticMarkup(<>{renderRichText([null] as any)}</>)).toBe('');
  });
});

describe('renderRichText overrides', () => {
  const text = (value: string, marks?: any[]) => ({ type: 'text', text: value, ...(marks ? { marks } : {}) });
  const doc = (...content: any[]) => ({ type: 'doc', content }) as any;
  const p = (...content: any[]) => ({ type: 'paragraph', content });
  const html = (input: any, components: LocalessReactRichTextComponents) =>
    renderToStaticMarkup(<>{renderRichText(input, { components })}</>);

  it('gives a custom link flat props to spread onto its element', () => {
    const link = { type: 'link', attrs: { href: 'https://x.com', target: '_blank', rel: null, class: 'editor' } };
    expect(html(doc(p(text('Go', [link]))), { link: props => <a {...props} id="x" /> })).toBe(
      '<p><a target="_blank" href="https://x.com" class="editor" id="x">Go</a></p>'
    );
  });

  it('gives a custom link a checked href, and renders a blocked link as its text without calling it', () => {
    const hrefs: string[] = [];
    const Link = ({ href, children }: LocalessReactRichTextComponentProps['link']) => {
      hrefs.push(href);
      return <b>{children}</b>;
    };
    const link = (href: string) => ({ type: 'link', attrs: { href } });
    expect(html(doc(p(text('a', [link(' /a ')]), text('b', [link('javascript:alert(1)')]))), { link: Link })).toBe('<p><b>a</b>b</p>');
    expect(hrefs).toEqual(['/a']);
  });

  it('applies a custom node at every depth', () => {
    const list = (...content: any[]) => ({ type: 'bulletList', content: [{ type: 'listItem', content }] });
    expect(html(doc(list(p(text('a')), list(p(text('b'))))), { bulletList: props => <ul {...props} className="x" /> })).toBe(
      '<ul class="x"><li><p>a</p><ul class="x"><li><p>b</p></li></ul></li></ul>'
    );
  });

  it('gives a heading its level and text, a code block its language and code, and a rule no children', () => {
    const input = doc(
      { type: 'heading', attrs: { level: 2 }, content: [text('Hello '), text('you', [{ type: 'bold' }])] },
      { type: 'codeBlock', attrs: { language: 'js' }, content: [text('a < b')] },
      { type: 'horizontalRule' }
    );
    expect(
      html(input, {
        heading: ({ level, text, children }) => React.createElement(`h${level}`, { id: text }, children),
        codeBlock: ({ language, text }) => <pre data-language={language}>{text.length}</pre>,
        horizontalRule: props => <hr {...props} className="x" />,
      })
    ).toBe('<h2 id="Hello you">Hello <strong>you</strong></h2><pre data-language="js">5</pre><hr class="x"/>');
  });

  it('uses the component of a heading level before the one for every level', () => {
    const heading = (level: number) => ({ type: 'heading', attrs: { level }, content: [text(`H${level}`)] });
    const components: LocalessReactRichTextComponents = {
      h1: ({ children }) => <h1 className="big">{children}</h1>,
      heading: ({ level, children }) => <b data-level={level}>{children}</b>,
    };
    expect(html(doc(heading(1), heading(2)), components)).toBe('<h1 class="big">H1</h1><b data-level="2">H2</b>');
    expect(html(doc(heading(1), heading(2)), { h1: components.h1 })).toBe('<h1 class="big">H1</h1><h2>H2</h2>');
  });

  it('gives an image and a table cell props to spread onto their elements, inside a link too', () => {
    const link = { type: 'link', attrs: { href: '/a' } };
    const image = { type: 'image', attrs: { src: '/a.png', alt: null, title: 'T' }, marks: [link] };
    const cell = { type: 'tableCell', attrs: { colspan: 2, rowspan: 3, align: 'right' }, content: [p(text('go ', [link]), image)] };
    const input = doc({ type: 'table', content: [{ type: 'tableRow', content: [cell] }] });
    expect(
      html(input, {
        link: props => <a {...props} className="x" />,
        image: ({ children, ...props }) => <img {...props} loading="lazy" />,
        tableCell: ({ colSpan, rowSpan, align, children }) => (
          <td colSpan={colSpan} rowSpan={rowSpan} className={align}>
            {children}
          </td>
        ),
      })
    ).toBe(
      '<table><tbody><tr><td colSpan="2" rowSpan="3" class="right"><a href="/a" class="x">go ' +
        '<img src="/a.png" alt="" title="T" loading="lazy"/></a></td></tr></tbody></table>'
    );
  });

  it('gives every sibling a key, and React no attribute it does not know', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const { input } of [...richTextFixtures, ...richTextMarkdownFixtures]) {
      renderToStaticMarkup(<div>{renderRichText(input)}</div>);
      renderToStaticMarkup(<div>{renderRichText(input, { components: { text: ({ text }) => <>{text}</> } })}</div>);
    }
    expect(error.mock.calls).toEqual([]);
    error.mockRestore();
  });

  it('gives an unknown type its attributes as one object, so content cannot set props', () => {
    const input = doc({ type: 'video', attrs: { src: '/a.mp4', dangerouslySetInnerHTML: { __html: 'x' } } });
    const seen: any[] = [];
    const Video = (props: any) => {
      seen.push(props);
      return <i title={props.attrs.src} />;
    };
    expect(html(input, { video: Video })).toBe('<i title="/a.mp4"></i>');
    expect(Object.keys(seen[0])).toEqual(['attrs', 'children']);
  });

  it('passes no function, so a client component can be used from a server component', () => {
    const seen: any[] = [];
    const Client = ({ children, ...props }: any) => {
      seen.push(props);
      return <>{children}</>;
    };
    html(doc({ type: 'heading', attrs: { level: 1 }, content: [text('a', [{ type: 'link', attrs: { href: '/a' } }])] }), {
      heading: Client,
      link: Client,
      paragraph: () => null,
    });
    expect(seen).toEqual([{ level: 1, text: 'a' }, { href: '/a' }]);
  });
});

describe('LocalessRichText component', () => {
  it('renders content', () => {
    const input = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }] } as any;
    expect(renderToStaticMarkup(<LocalessRichText content={input} />)).toBe('<p>Hi</p>');
  });
});

describe('sanitizeUrl re-export', () => {
  it('applies the rich text URL allowlist', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('/path')).toBe('/path');
  });
});

describe('attributes', () => {
  for (const { title, input, attributes, expected } of [...richTextAttributesFixtures, ...richTextMarkdownAttributesFixtures]) {
    it(title, () => {
      const html = renderToStaticMarkup(<LocalessRichText content={input} attributes={attributes as LocalessReactRichTextAttributes} />);
      expect(toHtml(html)).toBe(expected);
    });
  }

  it('takes React attribute names and values, and leaves a type with a custom component to it', () => {
    const input = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a', marks: [{ type: 'bold' }, { type: 'italic' }] }] }],
    } as any;
    const html = renderToStaticMarkup(
      <LocalessRichText
        content={input}
        attributes={{ paragraph: { className: 'p', style: { color: 'red' }, tabIndex: 0 }, bold: { className: 'x' } }}
        components={{ bold: ({ children }) => <b>{children}</b> }}
      />
    );
    expect(html).toBe('<p class="p" style="color:red" tabindex="0"><b><em>a</em></b></p>');
  });

  it('types the values by element', () => {
    const attributes: LocalessReactRichTextAttributes = {
      heading: ({ level, text }) => ({ id: text, className: `title-${level.toFixed()}` }),
      link: ({ href, className }) => ({ title: href, className }),
      h1: ({ level }) => ({ tabIndex: level }),
      // @ts-expect-error a type the model does not have
      video: { className: 'x' },
    };
    expect(attributes).toBeDefined();
  });
});

describe('renderRichText images of an asset', () => {
  const input: any = { type: 'image', attrs: { asset: { kind: 'asset', uri: 'one' }, alt: 'One' } };
  const html = (node: React.ReactNode) => toHtml(renderToStaticMarkup(<>{node}</>));

  for (const { title, input, expected } of richTextAssetFixtures) {
    it(title, () => {
      expect(html(<LocalessRichText content={input} assetLink={richTextAssetLink} />)).toBe(expected);
    });
  }

  it('render as their alt text until localessInit has run, then with their address in its space', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(html(renderRichText(input))).toBe('<p>One</p>');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    localessInit({ origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' });
    const expected = '<img src="https://cms.example.com/api/cdn/v1/spaces/space-1/assets/one" alt="One">';
    expect(html(renderRichText(input))).toBe(expected);
    expect(html(<LocalessRichText content={input} />)).toBe(expected);
  });

  it('give a component the asset', () => {
    const Image = ({ asset, alt }: LocalessReactRichTextComponentProps['image']) => <img src={`/${asset?.uri}`} alt={alt} />;
    expect(html(renderRichText(input, { components: { image: Image }, assetLink: richTextAssetLink }))).toBe('<img src="/one" alt="One">');
  });
});
