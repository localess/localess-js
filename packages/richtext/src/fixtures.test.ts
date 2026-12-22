import { describe, expect, it } from 'vitest';

import { renderRichTextToHtml } from './render-html.js';
import {
  richTextAssetFixtures,
  richTextAssetLink,
  richTextAttributesFixtures,
  richTextFixtures,
  richTextMarkdownAttributesFixtures,
  richTextMarkdownFixtures,
} from './test-utils/fixtures.js';

describe('renderRichTextToHtml against the fixture corpus', () => {
  for (const fixture of [...richTextFixtures, ...richTextMarkdownFixtures]) {
    it(fixture.title, () => {
      expect(renderRichTextToHtml(fixture.input)).toBe(fixture.expected);
    });
  }
});

describe('renderRichTextToHtml against the attributes fixtures', () => {
  for (const { title, input, attributes, expected } of [...richTextAttributesFixtures, ...richTextMarkdownAttributesFixtures]) {
    it(title, () => {
      expect(renderRichTextToHtml(input, { attributes })).toBe(expected);
    });
  }

  it('leaves a type with a custom renderer to that renderer', () => {
    const input = { type: 'paragraph', content: [{ type: 'text', text: 'a' }] };
    const renderers = { paragraph: ({ children }: { children: string }) => `<div>${children}</div>` };
    expect(renderRichTextToHtml(input, { renderers, attributes: { paragraph: { class: 'x' } } })).toBe('<div>a</div>');
  });

  it('skips a name that is not an attribute name', () => {
    expect(renderRichTextToHtml({ type: 'horizontalRule' }, { attributes: { horizontalRule: { 'x><script': 'y' } } })).toBe('<hr>');
  });
});

describe('renderRichTextToHtml against the asset fixtures', () => {
  for (const { title, input, expected } of richTextAssetFixtures) {
    it(title, () => {
      expect(renderRichTextToHtml(input, { assetLink: richTextAssetLink })).toBe(expected);
    });
  }
});
