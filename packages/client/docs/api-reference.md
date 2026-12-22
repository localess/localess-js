# Exports

Everything comes from the one entry point, `@localess/client`.

```typescript
// The client (docs/setup.md, docs/fetching.md, docs/assets.md)
export { localessClient }; // (options: LocalessClientOptions) => LocalessClient
export type { LocalessClient }; // getContentBySlug, getContentById, getLinks, getTranslations,
// assetLink, assetOriginalLink, assetDownloadLink, syncScriptUrl
export type { LocalessClientOptions }; // origin, spaceId, token, version, debug, cacheTTL, cache, fetchInit, timeoutMs, retry, fetch
export type { ContentFetchParams }; // locale, version, resolveLink, resolveReference, resolveAsset, fetchInit, signal
export type { LinksFetchParams }; // kind, parentSlug, excludeChildren, version, fetchInit, signal
export type { TranslationFetchParams }; // version, fetchInit, signal
export type { ContentVersion }; // 'draft' | 'published'

// Tokens (docs/setup.md)
export { localessTokenType }; // (token: string) => LocalessTokenType | undefined, from the prefix: pub_, prv_, mgt_
export { localessTokenProblem }; // (token, { runtime, version?, dangerouslyAllowPreviewTokenInBrowser? }: LocalessTokenCheckOptions) => string | undefined; localessClient() throws it
export { localessTokenWarning }; // (token, options) => string | undefined: the warning for a Preview token allowed in the browser
export type { LocalessTokenType }; // 'public' | 'preview' | 'management'
export type { LocalessRuntime }; // 'server' | 'browser'
export type { LocalessTokenCheckOptions }; // runtime, version

// Configuration message, for framework packages (docs/setup.md)
export { logLocalessConfig }; // (config: LocalessConfigMessage, log?: (message: string) => void) => void; prints once, in development or with debug, or through log
export type { LocalessConfigMessage }; // sdk, origin, spaceId, token (its type is printed), components, fallbackComponent, enableSync, …

// Content helpers (docs/fetching.md, docs/assets.md)
export { findLink }; // (links: Links | undefined, link: ContentLink | undefined) => string; from @localess/model
export { findReference }; // <T>(references: References | undefined, reference: ContentReference | undefined) => Content<T> | undefined; from @localess/model
export { findAsset }; // (assets: Assets | undefined, asset: ContentAsset | undefined) => AssetMetadata | undefined; from @localess/model
export { buildAssetQueryString }; // (params?: AssetTransformParams) => string

// Asset URLs without a client or token (docs/assets.md)
export { localessAssets }; // (options: LocalessAssetsOptions) => LocalessAssets
export type { LocalessAssets }; // assetLink, assetOriginalLink, assetDownloadLink; LocalessClient extends it
export type { LocalessAssetsOptions }; // origin, spaceId

// Errors and resilience (docs/errors.md)
export { LocalessApiError }; // status, statusText, url, body, hint, attempts
export { LocalessNetworkError }; // origin, url, hint, cause, attempts, aborted
export type { LocalessRetryOptions }; // attempts, baseDelayMs, maxDelayMs, retryStatuses

// Caching (docs/caching.md)
export type { ICache }; // get, set, has; may return promises
export { TTLCache, NoCache, Cache }; // the built-in ICache implementations
export { DEFAULT_CACHE_MAX_ENTRIES }; // 1000, TTLCache's default cap
export type { LocalessFetchInit }; // { next?: { revalidate?, tags? }, cache?: RequestCache }
export { localessCacheTags }; // (spaceId, target: LocalessCacheTarget) => string[], broadest first
export { LOCALESS_CACHE_TAG }; // 'localess'
export type { LocalessCacheTarget }; // { kind: 'links' } | { kind: 'content', id } | { kind: 'slug', slug } | { kind: 'translations', locale }

// Deprecated: moved to @localess/live-preview (docs/visual-editor.md)
export { loadLocalessSync, localessEditable, localessEditableField, isBrowser, isServer, isIframe };
export type { LocalessSync, EventToApp, EventToAppOf, EventToAppType, EventCallback };
```

It also exports every type of `@localess/model`, unchanged: the content types (`Content`, `ContentData`, `ContentDataSchema`,
`ContentDataField`, `ContentMetadata`, `ContentAsset`, `ContentLink`, `ContentReference`, `ContentRichText`, `ContentRichTextMark`, `Links`,
`References`, `Assets`, `AssetMetadata`, `AssetTransformParams`, `Translations`, `Locale`, `Space`) and the schema wire types
(`SchemaExport`, `SchemaField`, `SchemaFieldKind`, …). `window.localess?: LocalessSync` is declared on the global `Window` interface.

## Content types

```typescript
type Content<T extends ContentData = ContentData> = ContentMetadata & {
  kind: 'document';
  locale: string; // the locale served, after any fallback
  data?: T;
  links?: Links; // with resolveLink: true
  references?: References; // with resolveReference: true
  assets?: Assets; // with resolveAsset: true
};

type ContentMetadata = {
  id: string;
  name: string;
  kind: 'folder' | 'document';
  slug: string;
  fullSlug: string;
  parentSlug: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
};

type ContentDataSchema = { _id: string; _schema: string }; // on every block

type ContentAsset = { kind: 'asset'; uri: string };
type ContentLink = { kind: 'link'; type: 'url' | 'content'; target: '_blank' | '_self'; uri: string };
type ContentReference = { kind: 'reference'; uri: string };
type ContentRichText = {
  // TipTap JSON; render it with your framework package or @localess/richtext
  type: string;
  content?: ContentRichText[];
  text?: string;
  marks?: ContentRichTextMark[];
  attrs?: Record<string, string | number | boolean | null | undefined>;
};

type Links = { [contentId: string]: ContentMetadata }; // a lookup can miss
type References = { [contentId: string]: Content }; // a lookup can miss
type Assets = { [assetId: string]: AssetMetadata }; // a lookup can miss
type AssetMetadata = {
  id: string;
  name: string;
  extension: string;
  type: string;
  alt?: string;
  width?: number;
  height?: number;
  size: number;
  duration?: number;
};
type Translations = { [key: string]: string };
```
