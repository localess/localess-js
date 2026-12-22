import { describe, expect, it } from 'vitest';

import { renderRichTextToHtml } from '../render-html.js';
import { richTextFixtures, richTextMarkdownFixtures } from '../test-utils/fixtures.js';
import { parseHtmlToRichText } from './index.js';

/**
 * The strongest correctness signal available: every fixture already backs the
 * TipTap parity test, so if rendering a fixture, parsing that HTML, and
 * rendering again reproduces the same string, the parser is the renderer's
 * inverse over the whole supported model.
 */
describe('HTML round-trip over the fixture corpus', () => {
  for (const fixture of richTextFixtures) {
    it(`round-trips: ${fixture.title}`, () => {
      const html = renderRichTextToHtml(fixture.input);
      const { doc } = parseHtmlToRichText(html);

      expect(renderRichTextToHtml(doc)).toBe(html);
    });
  }

  for (const fixture of richTextMarkdownFixtures) {
    it(`round-trips for display: ${fixture.title}`, () => {
      const html = renderRichTextToHtml(fixture.input);
      const { doc, unsupported } = parseHtmlToRichText(html, { target: 'display' });

      expect(renderRichTextToHtml(doc)).toBe(html);
      expect(unsupported).toEqual([]);
    });
  }

  it('reports nothing unsupported for any fixture', () => {
    for (const fixture of richTextFixtures) {
      const { unsupported } = parseHtmlToRichText(renderRichTextToHtml(fixture.input));
      expect(unsupported, fixture.title).toEqual([]);
    }
  });
});
