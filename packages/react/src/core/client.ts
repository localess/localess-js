import { localessClient as createClient } from '@localess/client';
import type { AssetTransformParams, ContentAsset, ContentData } from '@localess/model';
import type React from 'react';

import type { EventToAppOf, EventToAppType, LocalessClient, LocalessClientOptions, LocalessOptions } from './models/index.js';
import { logLocalessConfig } from './utils/config-message.js';
import { buildAssetQueryString, createSyncController } from './utils/index.js';

/** `@localess/react/vite` sets it in the call it generates: it printed the configuration in the terminal. */
type GeneratedOptions = { __configPrinted?: boolean };

let _origin: string | undefined = undefined;
let _components: Record<string, React.ElementType> = {};
let _fallbackComponent: React.ElementType | false | undefined = undefined;
const _sync = createSyncController('@localess/react');
let _assetPathPrefix = '';

/**
 * Creates a client that fetches content, links and translations. It needs no {@link defineLocaless}.
 *
 * Call it once, in a file of its own: the cache belongs to the client. With a Preview token, which reads drafts, that
 * is a file only the server loads. It throws for a token that cannot work, and for a Preview token in a browser.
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
  logLocalessConfig({ sdk: '@localess/react', origin, spaceId, token, version, cacheTTL, cache, fetchInit, debug });
  return client;
}

/**
 * Sets up rendering: which component renders which schema, live editing in the Visual Editor, and the space asset URLs
 * point to.
 *
 * It fetches nothing and takes no token: fetch with a client of your own, created with {@link localessClient}.
 *
 * Call it once at startup, before anything renders. Calling it again replaces the components and settings. Server and
 * browser code are separate programs, each with its own set-up: when blocks render in both, as in a hydrated page, it runs
 * in both. Next.js also bundles Client Components apart from Server Components, so a `'use client'` file that renders
 * `LocalessDocument` from `@localess/react` calls it itself (see `docs/prerendering.md`).
 *
 * In development it prints how it is configured, once: in the terminal on a server, collapsed in a browser's console.
 * `debug: true` prints it in production too.
 *
 * @param options - The space, the components and `enableSync`.
 *
 * @example
 * ```ts
 * import { defineLocaless, localessClient } from '@localess/react';
 * import { Page, Header, Teaser } from '@/components';
 *
 * defineLocaless({
 *   origin: 'https://my-localess.web.app',
 *   spaceId: 'YOUR_SPACE_ID',
 *   components: { page: Page, header: Header, teaser: Teaser },
 * });
 *
 * // In a server file, or wherever the app fetches:
 * export const client = localessClient({ origin: 'https://my-localess.web.app', spaceId: 'YOUR_SPACE_ID', token: 'YOUR_API_TOKEN' });
 * ```
 */
export function defineLocaless(options: LocalessOptions): void {
  const { origin, spaceId, debug, enableSync, components, fallbackComponent, __configPrinted } = options as LocalessOptions &
    GeneratedOptions;
  _origin = origin;

  // Built like @localess/client builds asset URLs: trailing slashes stripped from the origin.
  _assetPathPrefix = `${origin.replace(/\/+$/, '')}/api/cdn/v1/spaces/${spaceId}/assets/`;

  _components = components || {};
  _fallbackComponent = fallbackComponent;
  _sync.init(origin, enableSync, debug);
  if (!__configPrinted) {
    logLocalessConfig({
      sdk: '@localess/react',
      origin,
      spaceId,
      debug,
      enableSync,
      components: { registered: Object.keys(_components).length },
      fallbackComponent: fallbackComponent && (fallbackComponent.displayName || fallbackComponent.name || 'your component'),
    });
  }
}

/**
 * Looks up a React component by its schema key.
 *
 * Returns `undefined` when the key is not found.
 * Called internally by {@link LocalessComponent} and {@link LocalessServerComponent}.
 *
 * @param key - The schema key to look up (matches `content._schema`).
 * @returns The registered React component, or `undefined` if not found.
 */
export function getComponent(key: string): React.ElementType | undefined {
  return Object.hasOwn(_components, key) ? _components[key] : undefined;
}

/**
 * Returns the `fallbackComponent` given to {@link defineLocaless}: the component, `false` when such a block renders
 * nothing, or `undefined` if none is set.
 *
 * Called internally by {@link LocalessComponent} and {@link LocalessServerComponent}
 * when a schema key has no matching component in the registry.
 *
 * @returns The fallback React component, `false`, or `undefined`.
 */
export function getFallbackComponent(): React.ElementType | false | undefined {
  return _fallbackComponent;
}

/**
 * Returns `true` when Visual Editor sync is enabled and actually usable in the current context:
 * `enableSync: true` was passed to `defineLocaless`, code is running in the browser, and the page
 * is loaded inside the Visual Editor iframe.
 *
 * Self-sufficient: callers don't need to separately check {@link isBrowser} or {@link isIframe}.
 *
 * Used internally by {@link localessSyncOn} and {@link localessSyncOnChange} to decide whether to
 * subscribe to sync events — and therefore indirectly by {@link LocalessDocument}.
 *
 * @returns `true` if sync is enabled and usable, `false` otherwise.
 */
export function isSyncEnabled(): boolean {
  return _sync.isEnabled();
}

/**
 * Returns the raw `enableSync` flag passed to {@link defineLocaless}, without the
 * {@link isBrowser} / {@link isIframe} gating that {@link isSyncEnabled} applies.
 *
 * Module-scope state set by `defineLocaless()` in a Server Component is not visible to code
 * bundled into a separate Client Component module graph (Next.js App Router bundles Server
 * and Client Components separately). Use this to read the configured flag server-side and
 * pass it down as a prop — e.g. to {@link LocalessSync} — instead of calling `isSyncEnabled()`
 * (or this function) from within a Client Component, where the module-scope value was never set.
 *
 * @returns The `enableSync` value passed to `defineLocaless`, defaulting to `false`.
 */
export function isSyncConfigured(): boolean {
  return _sync.isConfigured();
}

/**
 * Whether the Visual Editor sync script runs in debug mode.
 *
 * Like {@link isSyncConfigured}, readable on the server, so `/rsc`'s `LocalessDocument` can
 * pass it down to its client-only listener.
 *
 * @returns The `debug` value passed to `defineLocaless` when sync is enabled, defaulting to `false`.
 */
export function isSyncDebug(): boolean {
  return _sync.isDebug();
}

/**
 * Resolves once the Visual Editor sync script has loaded and `window.localess` is available.
 *
 * Resolves immediately if sync was not enabled via `defineLocaless`, or if the script has already
 * loaded. Never rejects — a failed script load is logged via {@link loadLocalessSync} and resolves
 * anyway, since the rest of the app functions without live editing.
 *
 * Use this before subscribing directly to `window.localess.on(...)` to avoid a race where the
 * listener is attached before the sync script has run. Prefer {@link localessSyncOn} instead —
 * it wraps this exact pattern.
 *
 * @returns A promise that resolves when sync is ready (or immediately, if not applicable).
 *
 * @example
 * ```tsx
 * useEffect(() => {
 *   if (isSyncEnabled()) {
 *     localessSyncReady().then(() => {
 *       window.localess?.on(['input', 'change'], event => { ... });
 *     });
 *   }
 * }, []);
 * ```
 */
export function localessSyncReady(): Promise<void> {
  return _sync.ready();
}

/**
 * Subscribes to Visual Editor sync event(s), handling the `isSyncEnabled()` check and the
 * {@link localessSyncReady} wait internally so call sites don't have to.
 *
 * No-op if sync isn't enabled or usable in the current context (see {@link isSyncEnabled}).
 *
 * @param event - A single event type or array of event types to subscribe to.
 * @param callback - Called with the event, narrowed to the variant(s) matching `event`.
 * @returns A function that removes the subscription — return it from `useEffect`.
 *
 * @example
 * ```ts
 * useEffect(() => localessSyncOn('save', () => router.refresh()), []);
 * ```
 */
export function localessSyncOn<T extends EventToAppType>(event: T | T[], callback: (event: EventToAppOf<T>) => void): () => void {
  return _sync.on(event, callback);
}

/**
 * Subscribes to content-change Visual Editor sync events (`input` and `change`), handling the
 * `isSyncEnabled()` check and the {@link localessSyncReady} wait internally so call sites don't
 * have to.
 *
 * Equivalent to `localessSyncOn(['input', 'change'], callback)` (mirrors `window.localess.onChange`).
 * For other event types (`save`, `publish`, `unpublish`, `pong`, `enterSchema`, `leaveSchema`, `hoverSchema`), use {@link localessSyncOn}.
 *
 * No-op if sync isn't enabled or usable in the current context (see {@link isSyncEnabled}).
 *
 * @param callback - Called with the `input`/`change` event.
 * @returns A function that removes the subscription — return it from `useEffect`.
 *
 * @example
 * ```ts
 * useEffect(() => localessSyncOnChange(event => console.log(event.documentId, event.data)), []);
 * ```
 */
export function localessSyncOnChange(callback: (event: EventToAppOf<'change' | 'input'>) => void): () => void {
  return _sync.onChange(callback);
}

/**
 * Subscribes to the live edits (`input` and `change`) of one document and calls `callback` with
 * the edited data and the event. Edits to other documents on the page — a shared header, or the previous page
 * after a link was clicked in the preview — are ignored.
 *
 * The usual way to apply live edits yourself; {@link LocalessDocument} uses it internally. No-op if sync isn't enabled or usable (see {@link isSyncEnabled}).
 *
 * @param documentId - The rendered document's `Content.id`.
 * @param callback - Called with the edited content data, and the event: `applyLiveEdit(content, event)` applies its data and
 *   the links, references and assets it points to.
 * @returns A function that removes the subscription — return it from `useEffect`.
 *
 * @example
 * ```ts
 * const [content, setContent] = useState(initial);
 * useEffect(
 *   () => localessSyncOnDocument(initial.id, (_data, event) => setContent(current => applyLiveEdit(current, event))),
 *   [initial.id]
 * );
 * ```
 */
export function localessSyncOnDocument<T extends ContentData = ContentData>(
  documentId: string,
  callback: (data: T, event: EventToAppOf<'change' | 'input'>) => void
): () => void {
  return _sync.onDocument(documentId, callback);
}

export function getOrigin() {
  if (!_origin) {
    console.error('[Localess] No origin found. Please check if the Localess is initialized. Use defineLocaless function.');
    throw new Error('[Localess] No origin found.');
  }
  return _origin;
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
 * ```tsx
 * {data.heroImage?.uri && (
 *   <img src={resolveAsset(data.heroImage)} alt={findAsset(assets, data.heroImage)?.alt ?? ''} />
 * )}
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
 * ```tsx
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
 * ```tsx
 * <a href={resolveAssetDownload(data.brochure)} download>Download</a>
 * ```
 */
export function resolveAssetDownload(asset: ContentAsset | undefined): string {
  return assetPath(asset, '/download');
}
