import { localessClient as createClient } from '@localess/client';
import type { AssetTransformParams, ContentAsset, ContentData } from '@localess/model';
import type { Component } from 'svelte';

import type { EventToAppOf, EventToAppType, LocalessClient, LocalessClientOptions, LocalessOptions } from './models/index.js';
import { buildAssetQueryString, createSyncController, logLocalessConfig } from './utils/index.js';

/** The call `@localess/svelte/vite` generates sets it: the plugin printed the configuration in the terminal. */
type GeneratedOptions = { __configPrinted?: boolean };

let _components: Record<string, Component<any>> = {};
let _fallbackComponent: Component<any> | false | undefined = undefined;
const _sync = createSyncController('@localess/svelte');
let _assetPathPrefix = '';

/** In development Svelte's hot reload wraps every component in a function named `wrapper`, and records the source file beside it. */
function componentName(component: Component<any>): string {
  const filename = Object.getOwnPropertySymbols(component).find(symbol => symbol.description === 'filename');
  const path = filename && (component as unknown as Record<symbol, unknown>)[filename];
  const file =
    typeof path === 'string'
      ? path
          .split(/[\\/]/)
          .pop()
          ?.replace(/\.svelte$/, '')
      : undefined;
  return file || component.name || 'your component';
}

/**
 * Creates a client that fetches content, links and translations. It needs no {@link defineLocaless}.
 *
 * Call it once, in a file of its own: the cache belongs to the client. With a Preview token, which reads drafts, that
 * is a file only the server loads, such as `src/lib/server/localess.ts`. It throws for a token that cannot work,
 * and for a Preview token in a browser.
 *
 * In development it prints how it is configured, once, as `defineLocaless` does: the token's type, never its value,
 * the version it reads and its cache. `debug: true` prints it in production too.
 *
 * @param options - The space, the token, and how to fetch and cache.
 * @returns The client.
 *
 * @example
 * ```ts
 * export const client = localessClient({ origin: 'https://my-localess.web.app', spaceId: 'YOUR_SPACE_ID', token: 'YOUR_API_TOKEN' });
 * ```
 */
export function localessClient(options: LocalessClientOptions): LocalessClient {
  const client = createClient(options);
  const { origin, spaceId, token, version, cacheTTL, cache, fetchInit, debug } = options;
  logLocalessConfig({ sdk: '@localess/svelte', origin, spaceId, token, version, cacheTTL, cache, fetchInit, debug });
  return client;
}

/**
 * Sets up rendering: which component renders which schema, live editing in the Visual Editor, and the space asset URLs
 * point to.
 *
 * It fetches nothing and takes no token: fetch with a client of your own, created with {@link localessClient}.
 *
 * Call it at the top of the root layout's `<script>`, which runs before anything renders, on the server and in the
 * browser. With the `@localess/svelte/vite` plugin `import 'virtual:localess'` calls it. Calling it again replaces the
 * components and settings.
 *
 * In development it prints how it is configured, once: in the terminal on a server, collapsed in a browser's console.
 * `debug: true` prints it in production too.
 *
 * @param options - The space, the components and `enableSync`.
 *
 * @example
 * ```svelte
 * <script lang="ts">
 *   import { defineLocaless } from '@localess/svelte';
 *   import Page from '#lib/components/localess/Page.svelte';
 *
 *   let { children } = $props();
 *
 *   defineLocaless({ origin: 'https://my-localess.web.app', spaceId: 'YOUR_SPACE_ID', components: { Page } });
 * </script>
 *
 * {@render children()}
 * ```
 */
export function defineLocaless(options: LocalessOptions): void {
  const { origin, spaceId, debug, enableSync, components, fallbackComponent, __configPrinted } = options as LocalessOptions &
    GeneratedOptions;

  // Built like @localess/client builds asset URLs: trailing slashes stripped from the origin.
  _assetPathPrefix = `${origin.replace(/\/+$/, '')}/api/cdn/v1/spaces/${spaceId}/assets/`;

  _components = components || {};
  _fallbackComponent = fallbackComponent;
  _sync.init(origin, enableSync, debug);
  if (__configPrinted) return;
  logLocalessConfig({
    sdk: '@localess/svelte',
    origin,
    spaceId,
    debug,
    enableSync,
    components: { registered: Object.keys(_components).length },
    fallbackComponent: fallbackComponent && componentName(fallbackComponent),
  });
}

export function getComponent(key: string): Component<any> | undefined {
  return Object.hasOwn(_components, key) ? _components[key] : undefined;
}

export function getFallbackComponent(): Component<any> | false | undefined {
  return _fallbackComponent;
}

export function isSyncEnabled(): boolean {
  return _sync.isEnabled();
}

/** Subscribes to Visual Editor sync event(s). Returns a function that removes the subscription. */
export function localessSyncOn<T extends EventToAppType>(event: T | T[], callback: (event: EventToAppOf<T>) => void): () => void {
  return _sync.on(event, callback);
}

/** Subscribes to `input` and `change`. Returns a function that removes the subscription. */
export function localessSyncOnChange(callback: (event: EventToAppOf<'change' | 'input'>) => void): () => void {
  return _sync.onChange(callback);
}

/**
 * Subscribes to the live edits (`input` and `change`) of one document, matched by its `Content.id`,
 * and calls `callback` with the edited content. Edits to other documents on the page are ignored.
 * Returns a function that removes the subscription.
 */
export function localessSyncOnDocument<T extends ContentData = ContentData>(
  documentId: string,
  callback: (data: T, event: EventToAppOf<'change' | 'input'>) => void
): () => void {
  return _sync.onDocument(documentId, callback);
}

function assetPath(asset: ContentAsset | undefined, suffix: string): string {
  const uri: unknown = asset?.uri;
  return _assetPathPrefix && typeof uri === 'string' && uri !== '' ? `${_assetPathPrefix}${encodeURIComponent(uri)}${suffix}` : '';
}

/**
 * Resolves a {@link ContentAsset} to its full URL string.
 *
 * Constructs the URL using the `origin` and `spaceId` from `defineLocaless`:
 * `{origin}/api/cdn/v1/spaces/{spaceId}/assets/{asset.uri}`
 *
 * @param asset - The asset an `asset` field holds; `undefined` for an empty field.
 * @param params - Transform parameters.
 * @returns The fully qualified asset URL string, or `''` for an empty field: left out, or stored with no `uri`.
 * @throws {TypeError} When `w`, `h` or `q` is not a whole number in range, for an empty field too.
 *
 * @example
 * ```svelte
 * {#if data.heroImage?.uri}
 *   <img src={resolveAsset(data.heroImage)} alt={findAsset(assets, data.heroImage)?.alt ?? ''} />
 * {/if}
 * ```
 */
export function resolveAsset(asset: ContentAsset | undefined, params?: AssetTransformParams): string {
  const qs = buildAssetQueryString(params);
  return assetPath(asset, qs ? `?${qs}` : '');
}

/**
 * Resolves a {@link ContentAsset} to the URL for its stored bytes exactly as uploaded, served
 * inline.
 *
 * `resolveAsset` does **not** return these — a still raster is re-encoded at its format's default
 * quality even with no parameters, so a bare asset URL is a rendition. This is the only way to
 * retrieve the original file. Takes no transform params.
 *
 * @param asset - The asset an `asset` field holds; `undefined` for an empty field.
 * @returns The fully qualified passthrough URL string, or `''` for an empty field.
 *
 * @example
 * ```svelte
 * <a href={resolveAssetOriginal(data.heroImage)}>View the original file</a>
 * ```
 */
export function resolveAssetOriginal(asset: ContentAsset | undefined): string {
  return assetPath(asset, '/original');
}

/**
 * Resolves a {@link ContentAsset} to the URL for its stored bytes, served as an attachment
 * so the browser saves rather than displays them.
 *
 * Replaces `resolveAsset(asset, { download: true })`, removed in v4.
 *
 * @param asset - The asset an `asset` field holds; `undefined` for an empty field.
 * @returns The fully qualified download URL string, or `''` for an empty field.
 *
 * @example
 * ```svelte
 * <a href={resolveAssetDownload(data.brochure)} download>Download</a>
 * ```
 */
export function resolveAssetDownload(asset: ContentAsset | undefined): string {
  return assetPath(asset, '/download');
}
