import { describe, expect, it } from 'vitest';

import { schemaTypeName } from './schema-type-name.js';

describe('schemaTypeName', () => {
  it.each([
    ['hero-banner', 'HeroBanner'],
    ['hero_banner', 'HeroBanner'],
    ['hero.banner', 'HeroBanner'],
    ['hero banner', 'HeroBanner'],
    ['heroBanner', 'HeroBanner'],
    ['HeroBanner', 'HeroBanner'],
    ['page', 'Page'],
    ['Page', 'Page'],
  ])('gives %s the name %s', (id, name) => {
    expect(schemaTypeName(id)).toBe(name);
  });

  it('treats a run of separators as one', () => {
    expect(schemaTypeName('hero--banner__wide')).toBe('HeroBannerWide');
  });

  it('keeps the case inside a word, as Localess does', () => {
    expect(schemaTypeName('HTMLBlock')).toBe('HTMLBlock');
    expect(schemaTypeName('html-block')).toBe('HtmlBlock');
  });

  it('upper-cases a word that starts with a digit only where it can', () => {
    expect(schemaTypeName('section-2-col')).toBe('Section2Col');
  });
});
