# Exports

Everything but the Vite plugin comes from `@localess/svelte`.

```typescript
// Setup and fetching (docs/setup.md, docs/sveltekit.md, docs/vite.md)
export { defineLocaless }; // (options: LocalessOptions) => void: components, live editing, asset URLs; in the root layout's <script>
export { localessClient }; // (options: LocalessClientOptions) => LocalessClient: fetches; in a file of its own
export { localessTokenType }; // (token) => 'public' | 'preview' | 'management' | undefined, from its prefix
export { localessTokenProblem }; // (token, { version?, browser?, … }) => why it cannot be used (a Preview token in a browser, a Management token, no prefix, drafts with a Public token), or undefined
export type { LocalessTokenType };
export { LocalessApiError }; // status, statusText, url, body, hint, attempts
export { LocalessNetworkError }; // Localess could not be reached, or your `signal` cancelled the call: url, hint, cause, attempts, aborted
export type { LocalessOptions }; // what defineLocaless() takes: origin, spaceId, components?, fallbackComponent?, enableSync?, debug?
export type { LocalessClient, LocalessClientOptions }; // what localessClient() returns and takes
export type { ContentFetchParams, LinksFetchParams, TranslationFetchParams }; // the params of the client's methods
export type { ICache, LocalessRetryOptions, LocalessFetchInit }; // its `cache`, `retry` and `fetchInit` options

// Rendering (docs/components.md)
export { LocalessDocument }; // <LocalessDocument document={content} />: a page, with live edits
export { LocalessComponent }; // <LocalessComponent data links references assets locale />: one block
export { localessEditable }; // (block) => { 'data-ll-id', 'data-ll-schema' }: spread onto the block's root element
export { localessEditableField }; // <T>(name) => { 'data-ll-field': name }: spread onto an element
export type { LocalessSchemaProps }; // { data: T, links?, references?, assets?, locale? }: your schema components' props
export type { LocalessComponentProps }; // LocalessComponent's own props
export type { LocalessDocumentProps }; // { document: Content<T> }

// Links, references, assets, rich text (docs/content-helpers.md)
export { findLink }; // (links, link) => string; from @localess/model
export { findReference }; // <T>(references, reference) => Content<T> | undefined; from @localess/model
export { findAsset }; // (assets, asset) => AssetMetadata | undefined; from @localess/model
export { resolveAsset }; // (asset, params?: AssetTransformParams) => string: the URL of a re-encoded rendition, '' for an empty field
export { resolveAssetOriginal }; // (asset) => string: the URL of the uploaded bytes
export { resolveAssetDownload }; // (asset) => string: the URL that makes the browser save the file
export { LocalessRichText }; // <LocalessRichText content components? attributes? assetLink? />
export type { LocalessSvelteRichTextComponents }; // `components`: node or mark type => Svelte component
export type { LocalessSvelteRichTextComponentProps }; // the props of each type's component: LocalessSvelteRichTextComponentProps['link']
export type { LocalessSvelteRichTextAttributes }; // `attributes`: attributes to add to the default elements, per type
export type { LocalessRichTextAssetLink }; // `assetLink`: (asset: ContentAsset) => string, the `src` of an image that shows an asset
export { renderRichTextToHtml }; // (content, { renderers?, attributes?, assetLink? }?) => string of HTML; from @localess/richtext
export type { LocalessRichTextHtmlOptions }; // the options of renderRichTextToHtml
export { escapeHtml, escapeAttr, sanitizeUrl }; // for the string `renderers` of renderRichTextToHtml; from @localess/richtext
export type { LocalessRichTextInput, LocalessRichTextDocument, LocalessRichTextNode, LocalessRichTextMark }; // from @localess/richtext

// Schema names (docs/vite-plugin.md)
export { schemaTypeName }; // (id: string) => string: 'hero-banner' -> 'HeroBanner', how the Vite plugin matches files

// Visual Editor (docs/visual-editor.md)
export { localessSyncOnDocument }; // <T>(documentId, callback(data, event)) => unsubscribe
export { applyLiveEdit }; // (content, event) => content with the edit's data, links, references and assets
export { localessSync }; // <T>(events) => Readable<EventToAppOf<T> | undefined>
export type { EventToAppType, EventToAppOf, LiveEdit }; // from @localess/live-preview; LiveEdit: what input and change carry
```

It also exports every type of `@localess/model`, unchanged: `Content`, `ContentData`, `ContentDataSchema`, `ContentMetadata`,
`ContentAsset`, `ContentLink`, `ContentReference`, `ContentRichText`, `Links`, `References`, `Assets`, `AssetMetadata`,
`AssetTransformParams`, `Translations`, `Locale`, `Space`, and the schema wire types.

The client `localessClient()` returns has `getContentBySlug`, `getContentById`, `getLinks`, `getTranslations`, `assetLink`,
`assetOriginalLink`, `assetDownloadLink` and `syncScriptUrl`. Its options, errors, caching and retries are those of `@localess/client`,
whose own docs ship in its package.

## `@localess/svelte/vite`

```typescript
export { localess }; // (options: LocalessOptions) => Plugin[]
export type { LocalessOptions }; // the plugin's: { origin, spaceId, enableSync?, debug?, componentsDir?, components?, fallbackComponent? }; its components are paths, not those of defineLocaless()

// @localess/svelte/vite/virtual-modules — reference it in src/app.d.ts
declare module 'virtual:localess' {} // import it once, in the root layout: it calls defineLocaless()
declare module 'virtual:localess-components' {} // internal
```

See `docs/vite-plugin.md`.
