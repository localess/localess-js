import { describe, expect, it } from 'vitest';

import { renderRichTextToHtml } from './render-html.js';
import { richTextFixtures } from './test-utils/fixtures.js';

describe('renderRichTextToHtml against the fixture corpus', () => {
  for (const fixture of richTextFixtures) {
    it(fixture.title, () => {
      expect(renderRichTextToHtml(fixture.input)).toBe(fixture.expected);
    });
  }
});
