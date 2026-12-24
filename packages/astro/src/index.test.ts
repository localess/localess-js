import { describe, expect, it } from 'vitest';

import {
  escapeAttr,
  escapeHtml,
  findAsset,
  findLink,
  findReference,
  isBrowser,
  isIframe,
  localess,
  LocalessApiError,
  localessEditable,
  localessIntegration,
  LocalessNetworkError,
  localessTokenProblem,
  localessTokenType,
  sanitizeUrl,
  schemaTypeName,
} from './index.js';

describe('index barrel', () => {
  it('re-exports the localess integration factory under both names', () => {
    expect(typeof localess).toBe('function');
    expect(typeof localessIntegration).toBe('function');
    expect(localess).toBe(localessIntegration);
  });

  it('re-exports isBrowser/isIframe/localessEditable as callable functions, not erased as type-only exports', () => {
    expect(typeof isBrowser).toBe('function');
    expect(typeof isIframe).toBe('function');
    expect(typeof localessEditable).toBe('function');
  });

  it('re-exports the rich text escaping and URL helpers for custom string renderers', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(escapeAttr('"')).toBe('&quot;');
    expect(escapeHtml('<')).toBe('&lt;');
  });

  it('re-exports the content helpers of @localess/model', () => {
    expect(findLink({ a: { fullSlug: 'about' } as any }, { kind: 'link', type: 'content', target: '_self', uri: 'a' })).toBe('/about');
    expect(findReference({ r: { id: 'r' } as any }, { kind: 'reference', uri: 'r' })?.id).toBe('r');
    expect(findAsset({ i: { id: 'i' } as any }, { kind: 'asset', uri: 'i' })?.id).toBe('i');
    expect(schemaTypeName('hero-banner')).toBe('HeroBanner');
  });

  it('re-exports the error classes as constructible classes, not erased as type-only exports', () => {
    expect(typeof LocalessApiError).toBe('function');
    expect(typeof LocalessNetworkError).toBe('function');
    expect(new LocalessApiError(404, 'Not Found', 'https://example.com', undefined, 'hint')).toBeInstanceOf(Error);
  });

  it('re-exports the token helpers of @localess/client', () => {
    expect(localessTokenType('pub_abc')).toBe('public');
    expect(localessTokenProblem('mgt_abc')).toContain('Management token');
  });

  it('no longer exports the removed plain-library API', async () => {
    const barrel = await import('./index.js');
    expect((barrel as any).localessInit).toBeUndefined();
    expect((barrel as any).getLocalessClient).toBeUndefined();
    expect((barrel as any).registerComponent).toBeUndefined();
    expect((barrel as any).setComponents).toBeUndefined();
    expect((barrel as any).setFallbackComponent).toBeUndefined();
  });

  it('no longer exports the component naming helpers', async () => {
    const barrel = await import('./index.js');
    expect((barrel as any).toCamelCase).toBeUndefined();
    expect((barrel as any).normalizeComponentKey).toBeUndefined();
  });
});
