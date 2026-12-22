import {
  richTextAssetFixtures,
  richTextAssetLink,
  richTextAttributesFixtures,
  richTextFixtures,
  richTextMarkdownAttributesFixtures,
  richTextMarkdownFixtures,
} from '@localess/richtext/test-utils';
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';

import RichLink from '../__fixtures__/rich-link.svelte';
import RichTextHarness from '../__fixtures__/rich-text-harness.svelte';
import LocalessRichText from './LocalessRichText.svelte';

/** Drops Svelte's anchor comments, and the escape of `>`, which it leaves out. */
function comparable(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/&gt;/g, '>');
}

describe('LocalessRichText on the server', () => {
  for (const { title, input, expected } of [...richTextFixtures, ...richTextMarkdownFixtures]) {
    it(title, () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      expect(comparable(render(LocalessRichText, { props: { content: input as any } }).body)).toBe(comparable(expected));
    });
  }

  for (const { title, input, attributes, expected } of [...richTextAttributesFixtures, ...richTextMarkdownAttributesFixtures]) {
    it(title, () => {
      const props = { content: input as any, attributes: attributes as any };
      expect(comparable(render(LocalessRichText, { props }).body)).toBe(comparable(expected));
    });
  }

  for (const { title, input, expected } of richTextAssetFixtures) {
    it(title, () => {
      const props = { content: input as any, assetLink: richTextAssetLink };
      expect(comparable(render(LocalessRichText, { props }).body)).toBe(comparable(expected));
    });
  }

  it('gives an image of an asset its address in the space of localessInit', () => {
    const content: any = { type: 'image', attrs: { asset: { kind: 'asset', uri: 'one' }, alt: 'One' } };
    expect(comparable(render(RichTextHarness, { props: { content } }).body)).toBe(
      '<img src="https://cms.example.com/api/cdn/v1/spaces/space-1/assets/one" alt="One">'
    );
  });

  it('renders components, and no event handlers', () => {
    const content: any = { type: 'text', text: 'a', marks: [{ type: 'link', attrs: { href: '/a' } }, { type: 'bold' }] };
    const props = { content, components: { link: RichLink }, attributes: { bold: { onclick: () => {}, class: 'strong' } } };
    expect(comparable(render(LocalessRichText, { props }).body)).toBe(
      '<a href="/a" data-asked="false"><strong class="strong">a</strong></a>'
    );
  });
});
