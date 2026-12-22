import {
  richTextAssetFixtures,
  richTextAssetLink,
  richTextAttributesFixtures,
  richTextFixtures,
  richTextMarkdownAttributesFixtures,
  richTextMarkdownFixtures,
} from '@localess/richtext/test-utils';
import { fireEvent, render } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';

import RichLink from '../__fixtures__/rich-link.svelte';
import RichNode from '../__fixtures__/rich-node.svelte';
import RichTextHarness from '../__fixtures__/rich-text-harness.svelte';
import RichTitle from '../__fixtures__/rich-title.svelte';
import type { LocalessSvelteRichTextAttributes } from '../models/index.js';
import LocalessRichText from './LocalessRichText.svelte';

function domNormalize(html: string): string {
  const el = document.createElement('div');
  el.innerHTML = html;
  return el.innerHTML;
}

/** Svelte 5 marks its blocks with `<!---->` anchor comments — framework artifacts, not content. */
function contentHtml(container: HTMLElement): string {
  return container.innerHTML.replace(/<!---->/g, '');
}

describe('LocalessRichText fixture parity', () => {
  for (const fixture of [...richTextFixtures, ...richTextMarkdownFixtures]) {
    it(fixture.title, () => {
      const { container } = render(LocalessRichText, { props: { content: fixture.input as any } });
      expect(contentHtml(container)).toBe(domNormalize(fixture.expected));
    });
  }
});

describe('LocalessRichText reactivity', () => {
  it('updates when content changes (fixes the one-shot store bug)', async () => {
    const docOf = (text: string): any => ({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
    });
    const { container, rerender } = render(LocalessRichText, { props: { content: docOf('One') } });
    expect(contentHtml(container)).toBe('<p>One</p>');
    await rerender({ content: docOf('Two') });
    expect(contentHtml(container)).toBe('<p>Two</p>');
  });
});

describe('LocalessRichText components', () => {
  const text = (value: string, ...marks: any[]): any => ({ type: 'text', text: value, ...(marks.length > 0 ? { marks } : {}) });
  const p = (...content: any[]): any => ({ type: 'paragraph', content });
  const link = (href: string): any => ({ type: 'link', attrs: { href, target: '_blank', class: null } });
  const propsOf = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>('[data-props]')].map(el => [JSON.parse(el.dataset.props!), el.textContent]);

  it('replaces a mark at every depth, with flat props and its children', async () => {
    const list: any = {
      type: 'bulletList',
      content: [{ type: 'listItem', content: [p(text('a ', link('/a')), text('b', link('/a'), { type: 'bold' }))] }],
    };
    const { container } = render(LocalessRichText, { props: { content: list, components: { link: RichLink } } });
    expect(contentHtml(container)).toBe(
      '<ul><li><p><a target="_blank" href="/a" data-asked="false">a <strong>b</strong></a></p></li></ul>'
    );
  });

  it('keeps the state of a component when the content around it changes', async () => {
    const props = (before: string) => ({ content: p(text(before), text('a', link('/a'))), components: { link: RichLink } });
    const { container, rerender } = render(LocalessRichText, { props: props('One ') });
    const anchor = container.querySelector('a')!;
    await fireEvent.click(anchor);
    expect(anchor.dataset.asked).toBe('true');
    await rerender(props('Two '));
    expect(container.textContent).toBe('Two a');
    expect(container.querySelector('a')).toBe(anchor);
    expect(anchor.dataset.asked).toBe('true');
  });

  it('gives a heading its level and text, and uses the component of a level first', () => {
    const content: any = [1, 2].map(level => ({
      type: 'heading',
      attrs: { level },
      content: [text('T'), text(level + '', { type: 'bold' })],
    }));
    const { container } = render(LocalessRichText, { props: { content, components: { heading: RichNode, h1: RichTitle } } });
    expect(propsOf(container)).toEqual([[{ level: 2, text: 'T2' }, 'T2']]);
    expect(container.querySelector('h1#T1')?.textContent).toBe('T1');
  });

  it('gives a code block its language and code', () => {
    const content: any = { type: 'codeBlock', attrs: { language: 'js' }, content: [text('a < b')] };
    const { container } = render(LocalessRichText, { props: { content, components: { codeBlock: RichNode } } });
    expect(propsOf(container)).toEqual([[{ language: 'js', text: 'a < b' }, 'a < b']]);
  });

  it('renders a component without children for an empty node', () => {
    const { container } = render(LocalessRichText, {
      props: { content: [p(), { type: 'horizontalRule' }], components: { paragraph: RichNode, horizontalRule: RichNode } },
    });
    expect(contentHtml(container)).toBe('<div data-props="{}"></div><div data-props="{}"></div>');
  });

  it('gives an image and a table cell flat props, inside a link too', () => {
    const image = { type: 'image', attrs: { src: '/a.png', alt: null, title: 'T' }, marks: [link('/a')] };
    const cell = { type: 'tableCell', attrs: { colspan: 2, rowspan: 1, align: 'right' }, content: [p(text('go ', link('/a')), image)] };
    const content: any = { type: 'table', content: [{ type: 'tableRow', content: [cell] }] };
    const components = { link: RichLink, image: RichNode, tableCell: RichNode };
    const { container } = render(LocalessRichText, { props: { content, components } });
    expect(propsOf(container)).toEqual([
      [{ colspan: 2, align: 'right' }, 'go '],
      [{ src: '/a.png', alt: '', title: 'T' }, ''],
    ]);
    expect(container.querySelectorAll('a')).toHaveLength(1);
    expect(container.querySelector('a > [data-props]')).not.toBeNull();
  });

  it('gives a type the model does not have its stored attributes', () => {
    const content: any = { type: 'video', attrs: { src: 'v.mp4' } };
    const { container } = render(LocalessRichText, { props: { content, components: { video: RichNode } } });
    expect(propsOf(container)).toEqual([[{ attrs: { src: 'v.mp4' } }, '']]);
  });

  it('renders a link without a usable URL as its text', () => {
    const content = p(text('a', link('javascript:alert(1)')));
    const { container } = render(LocalessRichText, { props: { content, components: { link: RichLink } } });
    expect(contentHtml(container)).toBe('<p>a</p>');
  });
});

describe('LocalessRichText attributes', () => {
  for (const { title, input, attributes, expected } of [...richTextAttributesFixtures, ...richTextMarkdownAttributesFixtures]) {
    it(title, () => {
      const { container } = render(LocalessRichText, { props: { content: input, attributes } });
      expect(contentHtml(container)).toBe(domNormalize(expected));
    });
  }

  it('types the values by element', () => {
    const attributes: LocalessSvelteRichTextAttributes = {
      link: ({ href }) => ({ download: href }),
      orderedList: { type: 'A' },
      image: ({ alt }) => ({ loading: 'lazy', title: alt }),
      tableHeader: { scope: 'col' },
      tableCell: ({ align }) => ({ headers: align, align: null }),
      // @ts-expect-error not an attribute of a paragraph
      paragraph: { scope: 'col' },
    };
    expect(attributes).toBeDefined();
  });

  it('sets an event handler', async () => {
    const onclick = vi.fn((event: Event) => event.preventDefault());
    const content: any = { type: 'text', text: 'a', marks: [{ type: 'link', attrs: { href: '/a' } }] };
    const { container } = render(LocalessRichText, { props: { content, attributes: { link: ({ href }) => ({ onclick, title: href }) } } });
    expect(contentHtml(container)).toBe('<a href="/a" title="/a">a</a>');
    await fireEvent.click(container.querySelector('a')!);
    expect(onclick).toHaveBeenCalledTimes(1);
  });
});

describe('LocalessRichText images of an asset', () => {
  const content: any = { type: 'image', attrs: { asset: { kind: 'asset', uri: 'one' }, alt: 'One' } };

  for (const { title, input, expected } of richTextAssetFixtures) {
    it(title, () => {
      const { container } = render(LocalessRichText, { props: { content: input as any, assetLink: richTextAssetLink } });
      expect(contentHtml(container)).toBe(domNormalize(expected));
    });
  }

  it('get their address in the space of localessInit', () => {
    const { container } = render(RichTextHarness, { props: { content } });
    expect(contentHtml(container)).toBe('<img src="https://cms.example.com/api/cdn/v1/spaces/space-1/assets/one" alt="One">');
  });

  it('render as their alt text without localessInit', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(LocalessRichText, { props: { content } });
    expect(contentHtml(container)).toBe('<p>One</p>');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
