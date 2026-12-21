import type { AssetMetadata } from './asset-metadata.js';
import type { Assets } from './assets.js';
import type { ContentAsset } from './content-asset.js';

/**
 * Looks up the metadata of the asset an `asset` field points to: name, type, size, alt text, and dimensions.
 *
 * @param assets - The `assets` map a content fetch with `resolveAsset: true` returns.
 * @param asset - The asset an `asset` field holds; `undefined` for an empty optional field.
 * @returns The asset's metadata, or `undefined` when the field is empty, `assets` is missing, or it does not hold the
 *   asset: deleted, or `resolveAsset` was not requested.
 */
export function findAsset(assets: Assets | undefined, asset: ContentAsset | undefined): AssetMetadata | undefined {
  if (!assets || !asset || !Object.hasOwn(assets, asset.uri)) return undefined;
  return assets[asset.uri];
}
