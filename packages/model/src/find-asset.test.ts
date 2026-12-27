import { describe, expect, it } from 'vitest';

import type { AssetMetadata } from './asset-metadata.js';
import type { Assets } from './assets.js';
import { findAsset } from './find-asset.js';

const image: AssetMetadata = { id: 'img1', name: 'hero', extension: '.png', type: 'image/png', size: 1024, width: 800, height: 600 };
const assets: Assets = { img1: image };

describe('findAsset', () => {
  it("returns the asset's metadata", () => {
    expect(findAsset(assets, { kind: 'asset', uri: 'img1' })).toBe(image);
  });

  it('returns undefined for an asset the map does not hold', () => {
    expect(findAsset(assets, { kind: 'asset', uri: 'missing' })).toBeUndefined();
  });

  it('returns undefined without a map, or for an empty field', () => {
    expect(findAsset(undefined, { kind: 'asset', uri: 'img1' })).toBeUndefined();
    expect(findAsset(assets, undefined)).toBeUndefined();
  });

  it('returns undefined for a uri that names an Object.prototype member', () => {
    expect(findAsset(assets, { kind: 'asset', uri: 'toString' })).toBeUndefined();
  });
});
