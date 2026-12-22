import { SecurityContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import {
  richTextAssetFixtures,
  richTextAssetLink,
  richTextAttributesFixtures,
  richTextFixtures,
  richTextMarkdownAttributesFixtures,
  richTextMarkdownFixtures,
} from '@localess/richtext/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';

import { provideLocaless } from '../localess.providers';
import { escapeAttr, escapeHtml, LocalessRichTextPipe, sanitizeUrl } from './rich-text.pipe';

describe('LocalessRichTextPipe', () => {
  let pipe: LocalessRichTextPipe;
  let sanitizer: DomSanitizer;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [LocalessRichTextPipe] });
    pipe = TestBed.inject(LocalessRichTextPipe);
    sanitizer = TestBed.inject(DomSanitizer);
  });

  const unwrap = (value: unknown): string | null => sanitizer.sanitize(SecurityContext.HTML, value as any);

  for (const fixture of [...richTextFixtures, ...richTextMarkdownFixtures]) {
    it(fixture.title, () => {
      expect(unwrap(pipe.transform(fixture.input as any))).toBe(fixture.expected);
    });
  }

  for (const { title, input, attributes, expected } of [...richTextAttributesFixtures, ...richTextMarkdownAttributesFixtures]) {
    it(title, () => {
      expect(unwrap(pipe.transform(input, undefined, attributes))).toBe(expected);
    });
  }

  for (const { title, input, expected } of richTextAssetFixtures) {
    it(title, () => {
      expect(unwrap(pipe.transform(input, undefined, undefined, richTextAssetLink))).toBe(expected);
    });
  }

  it('gives an image of an asset its address in the space of provideLocaless', () => {
    TestBed.resetTestingModule().configureTestingModule({
      providers: [LocalessRichTextPipe, provideLocaless({ origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' })],
    });
    const image: any = { type: 'image', attrs: { asset: { kind: 'asset', uri: 'one' }, alt: 'One' } };
    expect(String(unwrap(TestBed.inject(LocalessRichTextPipe).transform(image)))).toBe(
      '<img src="https://cms.example.com/api/cdn/v1/spaces/space-1/assets/one" alt="One">'
    );
  });

  it('applies custom renderers passed as the pipe argument', () => {
    const input: any = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }] };
    const html = unwrap(pipe.transform(input, { paragraph: ({ children }) => `<div class="rt-p">${children}</div>` }));
    expect(html).toBe('<div class="rt-p">Hi</div>');
  });
});

describe('rich text helper re-exports', () => {
  it('exposes the escaping and URL helpers for custom string renderers', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(escapeAttr('"')).toBe('&quot;');
    expect(escapeHtml('<')).toBe('&lt;');
  });
});
