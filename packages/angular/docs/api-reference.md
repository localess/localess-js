# Exports

Everything comes from the one entry point, `@localess/angular`.

```typescript
// Setup (docs/setup.md)
export { provideLocaless }; // (options: LocalessOptions, ...features: LocalessFeature[]) => EnvironmentProviders[]
export type { LocalessOptions }; // origin, spaceId, enableSync, debug
export { provideLocalessClient }; // (options: LocalessClientConfig) => EnvironmentProviders[]
export type { LocalessClientConfig }; // LocalessClientOptions without origin and spaceId: token, version, cacheTTL, …
export { withLocalessComponents }; // (components: LocalessComponentsMap, fallback?: AnySchemaComponent | false) => LocalessFeature
export type { LocalessFeature }; // what withLocalessComponents() returns, for provideLocaless()
export type { LocalessComponentsMap }; // Record<string, AnySchemaComponent | LocalessComponentLoader>
export type { LocalessComponentLoader }; // () => Promise<AnySchemaComponent>
export type { AnySchemaComponent }; // Type<SchemaComponent<any>>
export { isComponentLoader }; // (entry) => entry is LocalessComponentLoader
export { LOCALESS_CONFIG }; // InjectionToken<LocalessConfig>: the options provideLocaless() was given
export type { LocalessConfig }; // the same type as LocalessOptions
export { defaultConfig }; // LOCALESS_CONFIG's value without provideLocaless(): empty origin, spaceId
export { LOCALESS_CLIENT_CONFIG }; // InjectionToken<LocalessClientConfig>: the options provideLocalessClient() was given; no default
export { LOCALESS_COMPONENTS }; // InjectionToken<LocalessComponentsMap>, set by withLocalessComponents()
export { LOCALESS_FALLBACK_COMPONENT }; // InjectionToken<AnySchemaComponent | false>, set by withLocalessComponents()

// Fetching (docs/fetching.md)
export { LocalessContentService }; // contentBySlug, contentById, links; handed from server to browser via TransferState
export { LocalessTranslationService }; // fetch(locale, params?) => Promise<Translations>; handed from server to browser via TransferState
export { LocalessClientService }; // getContentBySlug, getContentById, getLinks, getTranslations, assetLink, assetOriginalLink, assetDownloadLink

// Rendering (docs/components.md)
export { LocalessDocument }; // <ll-document [document]>: a page, with live edits
export { LocalessComponentDirective }; // <ng-container [llComponent] [links] [references] [assets] [locale]>: one block
export { SchemaComponent }; // base class of schema components: data, links, references, assets, locale inputs;
// findLink, findReference, findAsset, assetUrl
export { LocalessComponentResolver }; // has(key), resolve(key): the registry lookup [llComponent] uses
export { ContentDirective }; // [llContent]: data-ll-id and data-ll-schema from a block
export { ContentIdDirective, ContentSchemaDirective, ContentFieldDirective }; // empty markers on data-ll-id, data-ll-schema, data-ll-field

// Links, references, assets, rich text (docs/content-helpers.md)
export { LinkPipe }; // links | llLink: link
export { AssetPipe }; // asset | llAsset: params
export { LocalessAssetService }; // link(asset, params?), originalLink(asset), downloadLink(asset)
export { findLink }; // (links, link) => string; from @localess/model
export { findReference }; // <T>(references, reference) => Content<T> | undefined; from @localess/model
export { findAsset }; // (assets, asset) => AssetMetadata | undefined; from @localess/model
export { LocalessRichTextPipe }; // value | llRichText: renderers : attributes : assetLink => SafeHtml
export { LocalessRichText }; // <ll-rich-text [content] [components] [attributes] [assetLink]>
export type { LocalessAngularRichTextComponents }; // `components`: node or mark type => Angular component, with a `children` input
export type { LocalessRichTextComponentProps }; // the inputs each type's component can declare; from @localess/richtext
export { SafeHtmlPipe }; // html | llSafeHtml: trusted HTML only
export { escapeHtml, escapeAttr, sanitizeUrl }; // for the string `renderers` of llRichText; from @localess/richtext
export type { LocalessRichTextAttributes }; // the `attributes` option: attributes to add to the default elements, per type; from @localess/richtext
export type { LocalessRichTextAssetLink }; // the `assetLink` option: (asset: ContentAsset) => string; from @localess/richtext
export type { LocalessRichTextInput, LocalessRichTextDocument, LocalessRichTextNode, LocalessRichTextMark }; // from @localess/richtext

// Visual Editor (docs/visual-editor.md)
export { LocalessSyncService }; // onDocument, on, onChange, enabled, ready
export { localessSyncEvent }; // <T>(events) => Signal<EventToAppOf<T> | undefined>, in an injection context
export { applyLiveEdit }; // (content, event) => content with the edit's data, links, references and assets; from @localess/live-preview
export { LOCALESS_SYNC_READY }; // InjectionToken<Promise<void>> behind ready()
export { LOCALESS_LATEST_EDITS }; // internal: the latest edit per document, replayed by onDocument
export { loadLocalessSync, isBrowser, isServer, isIframe, localessEditable, localessEditableField }; // from @localess/live-preview
export type { EventToAppType, EventToAppOf, EventToApp, EventCallback, LiveEdit, LocalessSync }; // from @localess/live-preview; LiveEdit: what input and change carry
```

It also re-exports:

- **Everything `@localess/client` exports**: `localessClient`, `LocalessApiError`, `LocalessNetworkError`, `ContentFetchParams`,
  `LinksFetchParams`, `TranslationFetchParams`, `buildAssetQueryString`, and the cache classes among them. `@localess/client` documents them
  in its own package.
- **Every type of `@localess/model`**, unchanged: `Content`, `ContentData`, `ContentDataSchema`, `ContentMetadata`, `ContentAsset`,
  `ContentLink`, `ContentReference`, `ContentRichText`, `Links`, `References`, `Assets`, `AssetMetadata`, `AssetTransformParams`,
  `Translations`, `Locale`, `Space`, and the schema wire types.
