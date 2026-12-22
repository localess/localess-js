import {
  richTextAttributesFixtures,
  richTextFixtures,
  richTextMarkdownAttributesFixtures,
  richTextMarkdownFixtures,
} from '@localess/richtext/test-utils';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import { LocalessRichText } from './components/localess-rich-text.js';
import { renderRichText } from './richtext.js';

function renderedHtml(input: any, components?: any): string {
  const nodes = renderRichText(input, { components });
  const wrapper = mount({ render: () => h('div', null, nodes == null ? [] : [nodes]) });
  return (wrapper.element as HTMLElement).innerHTML;
}

function domNormalize(html: string): string {
  const el = document.createElement('div');
  el.innerHTML = html;
  return el.innerHTML;
}

describe('renderRichText (vue) fixture parity', () => {
  for (const fixture of [...richTextFixtures, ...richTextMarkdownFixtures]) {
    it(fixture.title, () => {
      expect(renderedHtml(fixture.input)).toBe(domNormalize(fixture.expected));
    });
  }
});

describe('renderRichText (vue) malformed content', () => {
  it('skips entries that are not nodes, and renders a text node without text as empty', () => {
    const input = {
      type: 'doc',
      content: [
        null,
        { type: 'paragraph', content: [null, { type: 'text' }, { type: 'text', text: 'a', marks: [null, { type: 'bold' }] }] },
        { type: 'paragraph', content: 'x' },
      ],
    };
    expect(renderedHtml(input)).toBe('<p><strong>a</strong></p><p></p>');
    expect(renderedHtml([null])).toBe('');
  });
});

describe('vue overrides', () => {
  const text = (value: string, marks?: any[]) => ({ type: 'text', text: value, ...(marks ? { marks } : {}) });
  const doc = (...content: any[]) => ({ type: 'doc', content });
  const p = (...content: any[]) => ({ type: 'paragraph', content });
  // Render functions, not `template:` — the default `vue` build in vitest has no runtime template compiler.
  const element = (tag: string, attrs: Record<string, any> = {}, props: string[] = []) => ({
    props,
    render() {
      return h(tag, attrs, (this as any).$slots.default?.());
    },
  });

  it('puts the props a custom link does not declare on its root element', () => {
    const link = { type: 'link', attrs: { href: 'https://x.com', target: '_blank', rel: null, class: 'editor' } };
    expect(renderedHtml(doc(p(text('Go', [link]))), { link: element('a', { class: 'app' }) })).toBe(
      '<p><a class="app editor" target="_blank" href="https://x.com">Go</a></p>'
    );
  });

  it('renders a blocked link as its text, without the custom link', () => {
    const link = { type: 'link', attrs: { href: 'javascript:alert(1)' } };
    expect(renderedHtml(doc(p(text('Go', [link]))), { link: element('a', { class: 'app' }) })).toBe('<p>Go</p>');
  });

  it('adds no attribute of its own, and applies a custom node at every depth', () => {
    const list = (...content: any[]) => ({ type: 'bulletList', content: [{ type: 'listItem', content }] });
    expect(renderedHtml(doc(list(p(text('a')), list(p(text('b'))))), { bulletList: element('ul', { class: 'x' }) })).toBe(
      '<ul class="x"><li><p>a</p><ul class="x"><li><p>b</p></li></ul></li></ul>'
    );
  });

  it('uses the component of a heading level before the one for every level', () => {
    const heading = (level: number) => ({ type: 'heading', attrs: { level }, content: [text(`H${level}`)] });
    const components = { h1: element('h1', { class: 'big' }, ['level', 'text']), heading: element('b', {}, ['level', 'text']) };
    expect(renderedHtml(doc(heading(1), heading(2)), components)).toBe('<h1 class="big">H1</h1><b>H2</b>');
  });

  it('puts the props of an image and a table cell on their elements, inside a link too', () => {
    const link = { type: 'link', attrs: { href: '/a' } };
    const image = { type: 'image', attrs: { src: '/a.png', alt: null, title: 'T' }, marks: [link] };
    const cell = { type: 'tableCell', attrs: { colspan: 2, align: 'right' }, content: [p(text('go ', [link]), image)] };
    const input = doc({ type: 'table', content: [{ type: 'tableRow', content: [cell] }] });
    const components = { link: element('a', { class: 'x' }), image: element('img', { loading: 'lazy' }), tableCell: element('td') };
    expect(renderedHtml(input, components)).toBe(
      '<table><tbody><tr><td colspan="2" align="right"><a class="x" href="/a">go ' +
        '<img loading="lazy" src="/a.png" alt="" title="T"></a></td></tr></tbody></table>'
    );
  });

  it('gives a heading its level and text, and an unknown type its attributes as one object', () => {
    const Heading = {
      props: ['level', 'text'],
      render() {
        const { level, text: id, $slots } = this as any;
        return h(`h${level}`, { id }, $slots.default());
      },
    };
    const Video = {
      props: ['attrs'],
      render() {
        return h('video', { src: (this as any).attrs.src });
      },
    };
    const input = doc(
      { type: 'heading', attrs: { level: 2 }, content: [text('Hello '), text('you', [{ type: 'bold' }])] },
      { type: 'video', attrs: { src: '/a.mp4', innerHTML: 'x' } }
    );
    expect(renderedHtml(input, { heading: Heading, video: Video })).toBe(
      '<h2 id="Hello you">Hello <strong>you</strong></h2><video src="/a.mp4"></video>'
    );
  });
});

describe('LocalessRichText component', () => {
  it('renders content', () => {
    const input = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }] };
    const wrapper = mount({ render: () => h('div', h(LocalessRichText, { content: input as any })) });
    expect((wrapper.element as HTMLElement).innerHTML).toBe('<p>Hi</p>');
  });
});

describe('attributes', () => {
  const html = (props: any) => (mount({ render: () => h('div', h(LocalessRichText, props)) }).element as HTMLElement).innerHTML;

  for (const { title, input, attributes, expected } of [...richTextAttributesFixtures, ...richTextMarkdownAttributesFixtures]) {
    it(title, () => {
      expect(html({ content: input, attributes })).toBe(domNormalize(expected));
    });
  }

  it('takes what Vue takes, and leaves a type with a custom component to it', () => {
    let clicks = 0;
    const link = { type: 'link', attrs: { href: '#a', class: 'editor' } };
    const content = { type: 'paragraph', content: [{ type: 'text', text: 'a', marks: [link, { type: 'bold' }] }] };
    const wrapper = mount(LocalessRichText, {
      props: {
        content: content as any,
        attributes: { link: { class: ['x', { y: true }], style: { color: 'red' }, onClick: () => clicks++ }, bold: { class: 'z' } },
        components: { bold: { render: () => h('b') } },
      },
    });
    expect(wrapper.html()).toContain('<a href="#a" class="editor x y" style="color: red;"><b></b></a>');
    wrapper.find('a').element.click();
    expect(clicks).toBe(1);
  });
});
