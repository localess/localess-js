import type { AssetTransformParams, ContentAsset, ContentData } from '@localess/model';

import type { LiveEdit, LocalessClient } from '../models/index.js';

/**
 * Returns the `LocalessClient` instance built by the `localess()` integration
 * from `astro.config.mjs` and exposed on `globalThis` via a `page-ssr`-only script.
 *
 * @throws {Error} If the `localess()` integration has not been configured.
 */
export function getLocalessClient(): LocalessClient {
  if (!globalThis?.localessClientInstance) {
    console.error('[Localess] No client found. Please check if the `localess()` integration is configured in astro.config.mjs.');
    throw new Error('[Localess] No client found.');
  }
  return globalThis.localessClientInstance;
}

/**
 * Retrieves the unsaved edit stashed into `Astro.locals` by the live-preview middleware
 * (only present when `livePreview: true` and the current request is a validated
 * Visual Editor preview POST — see `live-preview/middleware.ts`).
 *
 * Returns the edit of `documentId`, its `data` and the `links`, `references` and `assets` it points to,
 * when the editor has edited it since the page loaded, so a page rendering several documents (e.g. a
 * shared header plus the page) shows the edits of each and keeps the others as fetched. Apply it with
 * `applyLiveEdit`. Empty when there is none.
 *
 * @param documentId The rendered document's `Content.id`.
 *
 * @example
 * ```ts
 * let content = await getLocalessClient().getContentBySlug('home', { resolveLink: true });
 * const preview = await getLivePayload(Astro, content.id);
 * if (preview.data) content = applyLiveEdit(content, preview);
 * ```
 */
export async function getLivePayload<T extends ContentData = ContentData>(
  { locals }: { locals: { _localess_preview_edits?: Record<string, LiveEdit> } },
  documentId: string
): Promise<(Omit<LiveEdit, 'data'> & { data: T }) | { data?: undefined }> {
  const edits = locals._localess_preview_edits;
  return edits && Object.hasOwn(edits, documentId) ? edits[documentId] : {};
}

/**
 * Resolves a {@link ContentAsset} to its full URL, delegating to the initialized
 * client's `assetLink` method. `''` for an empty field: left out (`undefined`), or stored with no `uri`.
 *
 * @example
 * ```astro
 * {data.heroImage?.uri && (
 *   <img src={resolveAsset(data.heroImage, { w: 800 })} alt={findAsset(assets, data.heroImage)?.alt ?? ''} />
 * )}
 * ```
 */
export function resolveAsset(asset: ContentAsset | undefined, params?: AssetTransformParams): string {
  return getLocalessClient().assetLink(asset, params);
}

/**
 * Resolves a {@link ContentAsset} to the URL for its stored bytes exactly as uploaded, served
 * inline, delegating to the initialized client's `assetOriginalLink` method.
 *
 * `resolveAsset` does **not** return these — a still raster is re-encoded at its format's default
 * quality even with no parameters, so a bare asset URL is a rendition. Takes no transform params.
 * `''` for an empty field.
 *
 * @example
 * ```astro
 * <a href={resolveAssetOriginal(data.heroImage)}>View the original file</a>
 * ```
 */
export function resolveAssetOriginal(asset: ContentAsset | undefined): string {
  return getLocalessClient().assetOriginalLink(asset);
}

/**
 * Resolves a {@link ContentAsset} to the URL for its stored bytes, served as an attachment,
 * delegating to the initialized client's `assetDownloadLink` method.
 *
 * Replaces `resolveAsset(asset, { download: true })`, removed in v4. `''` for an empty field.
 *
 * @example
 * ```astro
 * <a href={resolveAssetDownload(data.brochure)} download>Download</a>
 * ```
 */
export function resolveAssetDownload(asset: ContentAsset | undefined): string {
  return getLocalessClient().assetDownloadLink(asset);
}

declare global {
  var localessClientInstance: LocalessClient | undefined;
}
