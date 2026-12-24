import { AssetMetadata } from './asset-metadata.js';

/**
 * Key-Value Object. Where Key is Unique identifier for the Asset object and Value is Asset Metadata.
 *
 * A lookup can miss: the key is absent when the asset was deleted or `resolveAsset` was not requested, so check the result
 * before using it. Iterating the map (`Object.values`, `Object.entries`) yields only present values.
 * With `noUncheckedIndexedAccess` enabled in your `tsconfig.json`, TypeScript types a lookup as
 * `AssetMetadata | undefined` and keeps iteration non-optional.
 */
export type Assets = {
  [key: string]: AssetMetadata;
};
