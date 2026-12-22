// @vitest-environment node
import {
  richTextAttributesFixtures,
  richTextFixtures,
  richTextMarkdownAttributesFixtures,
  richTextMarkdownFixtures,
} from '@localess/richtext/test-utils';
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';

import RichLink from '../__fixtures__/rich-link.svelte';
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

  it('renders components, and no event handlers', () => {
    const content: any = { type: 'text', text: 'a', marks: [{ type: 'link', attrs: { href: '/a' } }, { type: 'bold' }] };
    const props = { content, components: { link: RichLink }, attributes: { bold: { onclick: () => {}, class: 'strong' } } };
    expect(comparable(render(LocalessRichText, { props }).body)).toBe(
      '<a href="/a" data-asked="false"><strong class="strong">a</strong></a>'
    );
  });
});
