import { localessClient } from '@localess/client';
import {
  richTextAssetFixtures,
  richTextAssetLink,
  richTextAttributesFixtures,
  richTextFixtures,
  richTextMarkdownAttributesFixtures,
  richTextMarkdownFixtures,
} from '@localess/richtext/test-utils';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { Window } from 'happy-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import RichLink from '../__fixtures__/RichLink.astro';
import RichNode from '../__fixtures__/RichNode.astro';
import LocalessRichText from './LocalessRichText.astro';

const { document } = new Window();

async function render(props: Record<string, any>): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(LocalessRichText, { props });
}

/** The HTML as the DOM holds it: Astro spells `<hr/>`, and escapes other characters than `renderRichTextToHtml`. */
function domHtml(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.innerHTML;
}

afterEach(() => vi.restoreAllMocks());

describe('LocalessRichText', () => {
  for (const { title, input, expected } of [...richTextFixtures, ...richTextMarkdownFixtures]) {
    it(title, async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      expect(domHtml(await render({ content: input }))).toBe(domHtml(expected));
    });
  }

  for (const { title, input, attributes, expected } of [...richTextAttributesFixtures, ...richTextMarkdownAttributesFixtures]) {
    it(title, async () => {
      expect(domHtml(await render({ content: input, attributes }))).toBe(domHtml(expected));
    });
  }
});

describe('LocalessRichText components', () => {
  const text = (value: string, ...marks: any[]): any => ({ type: 'text', text: value, ...(marks.length > 0 ? { marks } : {}) });
  const p = (...content: any[]): any => ({ type: 'paragraph', content });
  const link = (href: string): any => ({ type: 'link', attrs: { href, target: '_blank', class: 'editor' } });
  const node = (props: object, children = '') =>
    domHtml(`<div data-props='${JSON.stringify(props)}' data-children="${children !== ''}">${children}</div>`);

  it('replaces a mark at every depth, with flat props and its children in the slot', async () => {
    const content = {
      type: 'bulletList',
      content: [{ type: 'listItem', content: [p(text('a ', link('/a')), text('<b>', link('/a'), { type: 'bold' }), text(' c'))] }],
    };
    expect(await render({ content, components: { link: RichLink } })).toBe(
      '<ul><li><p><a href="/a" target="_blank" class="custom">a <strong>&lt;b&gt;</strong></a> c</p></li></ul>'
    );
  });

  it('gives a heading its level and text, and uses the component of a level first', async () => {
    const content = [1, 2].map(level => ({ type: 'heading', attrs: { level }, content: [text('T')] }));
    const html = await render({ content, components: { heading: RichNode, h1: RichLink } });
    expect(domHtml(html)).toBe(`<a class="custom">T</a>${node({ level: 2, text: 'T' }, 'T')}`);
  });

  it('gives a code block its language and code', async () => {
    const content = { type: 'codeBlock', attrs: { language: 'js' }, content: [text('a\n  b')] };
    const html = await render({ content, components: { codeBlock: RichNode } });
    expect(domHtml(html)).toBe(node({ language: 'js', text: 'a\n  b' }, 'a\n  b'));
  });

  it('gives a component of an empty node no slot', async () => {
    const html = await render({
      content: [p(), { type: 'horizontalRule' }],
      components: { paragraph: RichNode, horizontalRule: RichNode },
    });
    expect(domHtml(html)).toBe(node({}) + node({}));
  });

  it('gives an image flat props, inside a link too', async () => {
    const image = { type: 'image', attrs: { src: '/a.png', alt: null, title: 'T' }, marks: [link('/a')] };
    const html = await render({ content: [text('go ', link('/a')), image], components: { link: RichLink, image: RichNode } });
    expect(domHtml(html)).toBe(
      domHtml(`<a href="/a" target="_blank" class="custom">go ${node({ src: '/a.png', alt: '', title: 'T' })}</a>`)
    );
  });

  it('gives a table cell flat props, without a colspan or rowspan of one', async () => {
    const content = { type: 'tableCell', attrs: { colspan: 2, rowspan: 1, align: 'right' }, content: [p(text('a'))] };
    const html = await render({ content, components: { tableCell: RichNode } });
    expect(domHtml(html)).toBe(node({ colspan: 2, align: 'right' }, 'a'));
  });

  it('gives a type the model does not have its stored attributes', async () => {
    const html = await render({ content: { type: 'video', attrs: { src: 'v.mp4' } }, components: { video: RichNode } });
    expect(domHtml(html)).toBe(node({ attrs: { src: 'v.mp4' } }));
  });

  it('renders a link without a usable URL as its text', async () => {
    const html = await render({ content: p(text('a', link('javascript:alert(1)'))), components: { link: RichLink } });
    expect(html).toBe('<p>a</p>');
  });
});

describe('LocalessRichText images of an asset', () => {
  const content = { type: 'image', attrs: { asset: { kind: 'asset', uri: 'one' }, alt: 'One' } };

  afterEach(() => {
    globalThis.localessClientInstance = undefined;
  });

  for (const { title, input, expected } of richTextAssetFixtures) {
    it(title, async () => {
      expect(domHtml(await render({ content: input, assetLink: richTextAssetLink }))).toBe(domHtml(expected));
    });
  }

  it('get their address in the space of the integration', async () => {
    globalThis.localessClientInstance = localessClient({ origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' });
    expect(domHtml(await render({ content }))).toBe('<img src="https://cms.example.com/api/cdn/v1/spaces/space-1/assets/one" alt="One">');
  });

  it('render as their alt text without the integration', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await render({ content })).toBe('<p>One</p>');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
