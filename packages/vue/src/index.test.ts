import { describe, expect, it } from 'vitest';

import * as pkg from './index.js';

describe('@localess/vue public API', () => {
  it('exports the expected surface', () => {
    expect(pkg.Localess).toBeDefined();
    expect(pkg.LocalessComponent).toBeDefined();
    expect(pkg.localessEditable).toBeDefined();
    expect(pkg.localessEditableField).toBeDefined();
    expect(pkg.useLocaless).toBeDefined();
    expect(pkg.useLocalessAssets).toBeDefined();
    expect(pkg.LOCALESS_ASSETS_INJECTION_KEY).toBeDefined();
    expect(pkg.useLocalessSync).toBeDefined();
    expect(pkg.useLocalessRichText).toBeDefined();
    expect(pkg.LocalessApiError).toBeDefined();
    expect(pkg.findLink({ a: { fullSlug: 'about' } as any }, { kind: 'link', type: 'content', target: '_self', uri: 'a' })).toBe('/about');
    expect(pkg.findReference({ r: { id: 'r' } as any }, { kind: 'reference', uri: 'r' })?.id).toBe('r');
    expect(pkg.findAsset({ i: { id: 'i' } as any }, { kind: 'asset', uri: 'i' })?.id).toBe('i');
    expect(pkg.sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(pkg.escapeAttr('"')).toBe('&quot;');
    expect(pkg.escapeHtml('<')).toBe('&lt;');
  });
});
