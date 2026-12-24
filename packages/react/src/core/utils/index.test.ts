import { describe, expect, it } from 'vitest';

import { findAsset, findLink, findReference } from './index.js';

describe('core/utils re-exports', () => {
  it('findLink, findReference and findAsset are exported as callable functions, not erased as type-only exports', () => {
    expect(typeof findLink).toBe('function');
    expect(typeof findReference).toBe('function');
    expect(typeof findAsset).toBe('function');
  });
});
