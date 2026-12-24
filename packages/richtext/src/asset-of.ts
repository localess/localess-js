import type { ContentAsset } from '@localess/model';

/** The asset an `image` node shows, if it has a usable one. */
export function assetOf(attrs: Record<string, any> | null | undefined): ContentAsset | undefined {
  const asset = attrs?.asset;
  return asset?.kind === 'asset' && typeof asset.uri === 'string' && asset.uri !== '' ? asset : undefined;
}
