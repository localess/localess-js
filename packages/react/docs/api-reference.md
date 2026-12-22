# Exports by entry point

```typescript
// @localess/react — client-rendered apps and 'use client' files

// Setup and client
export { localessInit, getLocalessClient };
export { getComponent, getFallbackComponent }; // the registry localessInit() set
export { getOrigin }; // the origin given to localessInit(); throws before it runs

// Rendering
export { LocalessComponent }; // renders one block by data._schema; adds data-ll-* attributes; forwards ref
export { LocalessDocument }; // client component: renders document.data and applies live edits ('use client')
export { LocalessRichText, renderRichText, sanitizeUrl };
export { resolveAsset, resolveAssetOriginal, resolveAssetDownload };
export { useLocalessContent }; // fetches in the browser: { status: 'loading' | 'ready' | 'not-found' | 'error', content?, error? } ('use client')
export { useLocaless }; // fetches in the browser, applies live edits; the content or undefined ('use client')

// Visual Editor
export { isSyncEnabled }; // enableSync && in the browser && inside any iframe
export { isSyncConfigured }; // the enableSync flag alone
export { isSyncDebug }; // the debug flag, when sync is on; readable on the server
export { localessSyncReady, localessSyncOn, localessSyncOnChange, localessSyncOnDocument };
export { applyLiveEdit }; // (content, event) => content with the edit's data, links, references and assets
export { localessEditable, localessEditableField }; // data-ll-* attributes for a block / one of its fields
export { loadLocalessSync }; // (origin, options?): adds the sync script; no-op outside a browser iframe
export { createSyncController }; // a SyncController of its own, apart from the shared one localessInit() set up
export { isBrowser }; // typeof window !== 'undefined'
export { isServer }; // !isBrowser()
export { isIframe }; // in a browser, inside any iframe (not only the Visual Editor's)

// Utilities
export { findLink, buildAssetQueryString };
export { findReference }; // <T>(references, reference) => Content<T> | undefined; from @localess/model
export { findAsset }; // (assets, asset) => AssetMetadata | undefined; from @localess/model
export { schemaTypeName }; // (id) => the name Localess gives a schema: 'hero-banner' -> 'HeroBanner'; from @localess/model
export { LocalessApiError }; // thrown by getContentBySlug / getContentById on a non-2xx response
export { localessCacheTags }; // (spaceId, target): the Next.js cache tags the client gives a request
export { localessTokenType }; // (token) => 'public' | 'preview' | 'management' | undefined, from its prefix; from @localess/client
export { localessTokenProblem }; // (token, { runtime, version?, dangerouslyAllowPreviewTokenInBrowser? }) => why it cannot be used there, or undefined (setup.md)
export { localessTokenWarning }; // (token, options) => the warning for a Preview token allowed in the browser, or undefined

// Types
export type { LocalessOptions, AnyLocalessComponent, LocalessClient, LocalessClientOptions };
export type { LocalessSchemaProps, LocalessComponentProps, LocalessDocumentProps, LocalessRichTextProps, UseLocalessOptions };
export type { UseLocalessContentOptions, UseLocalessContentResult };
export type { LocalessReactRichTextComponents, LocalessReactRichTextOptions }; // the `components` map; { components?, attributes?, assetLink? }
export type { LocalessReactRichTextAttributes }; // the `attributes` option: attributes to add to the default elements, per type
export type { LocalessRichTextAssetLink }; // the `assetLink` option: (asset: ContentAsset) => string, the `src` of an image that shows an asset
export type { LocalessReactRichTextComponentProps }; // the props a component gets per type: LocalessReactRichTextComponentProps['link']
export type { ContentFetchParams, LinksFetchParams, TranslationFetchParams, AssetTransformParams };
export type { LocalessFetchInit, LocalessCacheTarget }; // fetchInit and localessCacheTags' target (setup.md, Caching in Next.js)
export type { ICache, LocalessRetryOptions }; // the cache and retry options (setup.md, All options)
export type { LocalessTokenType, LocalessRuntime, LocalessTokenCheckOptions }; // the token check's types
export type { Content, ContentData, ContentMetadata, ContentDataSchema, ContentDataField };
export type { ContentAsset, ContentRichText, ContentLink, ContentReference };
export type { Assets, Links, References, Translations };
export type { LocalessRichTextDocument, LocalessRichTextInput, LocalessRichTextMark, LocalessRichTextNode };
export type { LocalessSync, EventToApp, EventToAppOf, EventCallback, EventToAppType };
export type { LiveEdit }; // what an input or change event carries: { data, links?, references?, assets? }
```

```typescript
// @localess/react/ssr — server rendering, no live editing, smallest bundle
export { localessInit, getLocalessClient, getComponent, getFallbackComponent };
export { localessClient }; // raw client factory, for build-time scripts
export { LocalessServerComponent }; // like LocalessComponent, without data-ll-* attributes
export { LocalessServerDocument }; // like LocalessDocument, without live editing
export { LocalessRichText, renderRichText, sanitizeUrl };
export {
  resolveAsset,
  resolveAssetOriginal,
  resolveAssetDownload,
  findLink,
  findReference,
  findAsset,
  schemaTypeName,
  buildAssetQueryString,
  localessCacheTags,
  localessTokenType,
  localessTokenProblem,
  localessTokenWarning,
};
export { localessEditable, localessEditableField, loadLocalessSync, createSyncController, applyLiveEdit };
export { isBrowser, isServer, isIframe };
export { LocalessApiError };
export type { LocalessServerComponentProps, LocalessServerDocumentProps };
// + the same types as the default export
// Not here: LocalessComponent, LocalessDocument, useLocaless, useLocalessContent, the sync functions, isSyncConfigured, isSyncDebug, getOrigin
```

```typescript
// @localess/react/rsc — Next.js App Router: everything from /ssr, plus
export { LocalessComponent }; // safe in a Server Component
export { LocalessDocument }; // Server Component; live edits through a Server Action; needs a running server
export { useLocaless, useLocalessContent }; // 'use client'
export { isSyncEnabled, localessSyncOn, localessSyncOnChange, localessSyncOnDocument, localessSyncReady };
export type { LocalessDocumentProps };
// Not here: the default export's client-side LocalessDocument, isSyncConfigured, isSyncDebug, getOrigin
// (import those from @localess/react: they have no hooks, so they work in a Server Component)
```

```typescript
// @localess/react/vite — vite.config.ts only
export { localess }; // (options: LocalessOptions) => Plugin[]
export type { LocalessOptions, LocalessInitOptions }; // plugin options (componentsDir?, components?, fallbackComponentPath?, and the init options); not the main entry's LocalessOptions

// @localess/react/vite/virtual-modules — add to tsconfig compilerOptions.types
declare module 'virtual:localess-init' {}
declare module 'virtual:localess-components' {}
```

## Content types

The shapes you meet when rendering. Import them as types from `@localess/react` (or `/ssr`, `/rsc`): each entry point re-exports every
`@localess/model` type unchanged.

```typescript
type Content<T> = ContentMetadata & {
  kind: 'document'; // folders appear only in Links
  locale: string;
  data?: T; // the root block, with _id and _schema
  links?: Links; // filled when fetched with resolveLink: true
  references?: References; // filled when fetched with resolveReference: true
  assets?: Assets; // filled when fetched with resolveAsset: true
};

type ContentMetadata = {
  id: string;
  name: string;
  kind: 'folder' | 'document';
  slug: string;
  fullSlug: string;
  parentSlug: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
};

type Links = Record<string, ContentMetadata>; // keyed by content id
type References = Record<string, Content>; // keyed by content id: a ContentReference's uri
type Assets = Record<string, AssetMetadata>; // keyed by asset id: a ContentAsset's uri

type ContentLink = {
  kind: 'link';
  type: 'url' | 'content';
  target: '_blank' | '_self';
  uri: string; // a content id when type is 'content', otherwise the URL
};
type ContentReference = { kind: 'reference'; uri: string }; // uri: content id
type ContentAsset = { kind: 'asset'; uri: string }; // uri: asset id

type AssetMetadata = {
  id: string;
  name: string; // without the extension, e.g. 'hero-image'
  extension: string; // e.g. '.webp'
  type: string; // MIME type
  alt?: string;
  width?: number;
  height?: number;
  size: number;
  duration?: number;
};
```
