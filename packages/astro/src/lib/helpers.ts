import type { AssetTransformParams, ContentAsset, ContentData } from '@localess/model';

import type { LiveEdit } from '../models/index.js';
import { buildAssetQueryString } from '../utils/index.js';

/**
 * What every asset URL of the space starts with. The `localess()` integration defines it in the app's Vite build, so it is there
 * wherever the app's code runs: pages, endpoints, middleware, `<script>` tags and hydrated components.
 */
declare const __LOCALESS_ASTRO_ASSET_PATH__: string | undefined;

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
 * let content = await client.getContentBySlug('home', { resolveLink: true });
 * const preview = await getLivePayload(Astro, content.id);
 * if (preview.data) content = applyLiveEdit(content, preview);
 * ```
 */
export async function getLivePayload<T extends ContentData = ContentData>(
  { locals }: { locals: object },
  documentId: string
): Promise<(Omit<LiveEdit, 'data'> & { data: T }) | { data?: undefined }> {
  const edits = (locals as { _localess_preview_edits?: Record<string, LiveEdit> })._localess_preview_edits;
  return edits && Object.hasOwn(edits, documentId) ? edits[documentId] : {};
}

function assetPath(asset: ContentAsset | undefined, suffix: string): string {
  const prefix = typeof __LOCALESS_ASTRO_ASSET_PATH__ === 'undefined' ? '' : __LOCALESS_ASTRO_ASSET_PATH__;
  const uri: unknown = asset?.uri;
  return prefix && typeof uri === 'string' && uri !== '' ? `${prefix}${encodeURIComponent(uri)}${suffix}` : '';
}

/**
 * Resolves a {@link ContentAsset} to its full URL, in the space of the `localess()` integration. It needs no client, and works on
 * the server and in the browser.
 *
 * @param asset - The asset an `asset` field holds; `undefined` for an empty field.
 * @param params - Transform parameters.
 * @returns The URL, or `''` for an empty field: left out, or stored with no `uri`.
 * @throws {TypeError} When `w`, `h` or `q` is not a whole number in range, for an empty field too.
 *
 * @example
 * ```astro
 * {data.heroImage?.uri && (
 *   <img src={resolveAsset(data.heroImage, { w: 800 })} alt={findAsset(assets, data.heroImage)?.alt ?? ''} />
 * )}
 * ```
 */
export function resolveAsset(asset: ContentAsset | undefined, params?: AssetTransformParams): string {
  const qs = buildAssetQueryString(params);
  return assetPath(asset, qs ? `?${qs}` : '');
}

/**
 * Resolves a {@link ContentAsset} to the URL for its stored bytes exactly as uploaded, served inline.
 *
 * `resolveAsset` does **not** return these — a still raster is re-encoded at its format's default
 * quality even with no parameters, so a bare asset URL is a rendition. Takes no transform params.
 *
 * @param asset - The asset an `asset` field holds; `undefined` for an empty field.
 * @returns The URL, or `''` for an empty field.
 *
 * @example
 * ```astro
 * <a href={resolveAssetOriginal(data.heroImage)}>View the original file</a>
 * ```
 */
export function resolveAssetOriginal(asset: ContentAsset | undefined): string {
  return assetPath(asset, '/original');
}

/**
 * Resolves a {@link ContentAsset} to the URL for its stored bytes, served as an attachment, so the browser saves the file.
 *
 * Replaces `resolveAsset(asset, { download: true })`, removed in v4.
 *
 * @param asset - The asset an `asset` field holds; `undefined` for an empty field.
 * @returns The URL, or `''` for an empty field.
 *
 * @example
 * ```astro
 * <a href={resolveAssetDownload(data.brochure)} download>Download</a>
 * ```
 */
export function resolveAssetDownload(asset: ContentAsset | undefined): string {
  return assetPath(asset, '/download');
}
