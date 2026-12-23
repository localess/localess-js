import { describe, expect, it } from 'vitest';

import * as pkg from './index.js';

describe('@localess/svelte public API', () => {
  it('exports the expected surface', () => {
    expect(pkg.defineLocaless).toBeDefined();
    expect(pkg.localessClient).toBeDefined();
    expect(pkg.resolveAsset).toBeDefined();
    expect(pkg.resolveAssetOriginal).toBeDefined();
    expect(pkg.resolveAssetDownload).toBeDefined();
    expect(pkg.LocalessComponent).toBeDefined();
    expect(pkg.LocalessDocument).toBeDefined();
    expect(pkg.localessEditable).toBeDefined();
    expect(pkg.localessSync).toBeDefined();
    expect(pkg.LocalessRichText).toBeDefined();
    expect(pkg.LocalessApiError).toBeDefined();
    expect(pkg.LocalessNetworkError).toBeDefined();
    expect(pkg.findLink({ a: { fullSlug: 'about' } as any }, { kind: 'link', type: 'content', target: '_self', uri: 'a' })).toBe('/about');
    expect(pkg.findReference({ r: { id: 'r' } as any }, { kind: 'reference', uri: 'r' })?.id).toBe('r');
    expect(pkg.findAsset({ i: { id: 'i' } as any }, { kind: 'asset', uri: 'i' })?.id).toBe('i');
    expect(pkg.sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(pkg.escapeAttr('"')).toBe('&quot;');
    expect(pkg.escapeHtml('<')).toBe('&lt;');
    expect(pkg.localessTokenType('pub_abc')).toBe('public');
    expect(pkg.localessTokenProblem('mgt_abc')).toContain('Management token');
  });
});
