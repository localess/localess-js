import { localessClient as createClient } from '@localess/client';
import type { AssetTransformParams, ContentAsset, ContentData } from '@localess/model';
import type { Component } from 'vue';

import type { EventToAppOf, EventToAppType, LocalessClient, LocalessClientOptions, LocalessOptions } from './models/index.js';
import { buildAssetQueryString, createSyncController, logLocalessConfig } from './utils/index.js';

let _components: Record<string, Component> = {};
let _fallbackComponent: Component | false | undefined = undefined;
const _sync = createSyncController('@localess/vue');
let _assetPathPrefix = '';

/** `@localess/nuxt` and the call `@localess/vue/vite` generates set it: they printed the configuration in the terminal. */
type WrapperOptions = { __configPrinted?: boolean };

function componentName(component: Component): string {
  const { displayName, name, __name } = component as { displayName?: string; name?: string; __name?: string };
  return displayName || name || __name || 'your component';
}

/**
 * Creates a client that fetches content, links and translations. It needs no {@link defineLocaless}.
 *
 * Call it once, in a file of its own: the cache belongs to the client. With a Preview token, which reads drafts, that
 * is a file only the server loads; in an app that fetches in the browser, give it a Public token. It throws for a token that
 * cannot work, and for a Preview token in a browser.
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
  const { __configPrinted, ...clientOptions } = options as LocalessClientOptions & WrapperOptions;
  const client = createClient(clientOptions);
  const { origin, spaceId, token, version, cacheTTL, cache, fetchInit, debug } = clientOptions;
  if (!__configPrinted) logLocalessConfig({ sdk: '@localess/vue', origin, spaceId, token, version, cacheTTL, cache, fetchInit, debug });
  return client;
}

/**
 * Sets up rendering: which component renders which schema, live editing in the Visual Editor, and the space asset URLs
 * point to.
 *
 * It fetches nothing and takes no token: fetch with a client of your own, created with {@link localessClient}.
 *
 * Call it in `main.ts`, before the app mounts; if the app renders on a server, call it there too. In Nuxt the
 * `@localess/nuxt` module calls it, and with the `@localess/vue/vite` plugin `import 'virtual:localess'` does. Calling it again replaces the components and settings.
 *
 * In development it prints how it is configured, once: in the terminal on a server, collapsed in a browser's console.
 * `debug: true` prints it in production too.
 *
 * @param options - The space, the components and `enableSync`.
 *
 * @example
 * ```ts
 * import { defineLocaless } from '@localess/vue';
 * import { createApp } from 'vue';
 *
 * import App from './App.vue';
 * import Page from './components/localess/Page.vue';
 *
 * defineLocaless({ origin: 'https://my-localess.web.app', spaceId: 'YOUR_SPACE_ID', components: { Page } });
 *
 * createApp(App).mount('#app');
 * ```
 */
export function defineLocaless(options: LocalessOptions): void {
  const { origin, spaceId, debug, enableSync, components, fallbackComponent, __configPrinted } = options as LocalessOptions &
    WrapperOptions;

  // Built like @localess/client builds asset URLs: trailing slashes stripped from the origin.
  _assetPathPrefix = `${origin.replace(/\/+$/, '')}/api/cdn/v1/spaces/${spaceId}/assets/`;

  _components = components || {};
  _fallbackComponent = fallbackComponent;
  _sync.init(origin, enableSync, debug);
  if (__configPrinted) return;
  logLocalessConfig({
    sdk: '@localess/vue',
    origin,
    spaceId,
    debug,
    enableSync,
    components: { registered: Object.keys(_components).length },
    fallbackComponent: fallbackComponent && componentName(fallbackComponent),
  });
}

export function getComponent(key: string): Component | undefined {
  return Object.hasOwn(_components, key) ? _components[key] : undefined;
}

export function getFallbackComponent(): Component | false | undefined {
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
 * ```vue
 * <img v-if="data.heroImage?.uri" :src="resolveAsset(data.heroImage)" :alt="findAsset(assets, data.heroImage)?.alt ?? ''" />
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
 * ```vue
 * <a :href="resolveAssetOriginal(data.heroImage)">View the original file</a>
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
 * ```vue
 * <a :href="resolveAssetDownload(data.brochure)" download>Download</a>
 * ```
 */
export function resolveAssetDownload(asset: ContentAsset | undefined): string {
  return assetPath(asset, '/download');
}

/** @internal test-only helper to reset the component registry between test cases. */
export function setComponentsForTest(components: Record<string, Component>): void {
  _components = components;
}

/** @internal test-only helper to reset what `defineLocaless` set between test cases. */
export function resetClientForTest(): void {
  _components = {};
  _fallbackComponent = undefined;
  _assetPathPrefix = '';
  _sync.init('', false);
}
