# Exports

## `@localess/astro`

Functions and types, for `astro.config.mjs`, frontmatter, `<script>` tags and `.ts` files.

```typescript
// Setup and fetching (docs/setup.md, docs/fetching.md)
export { localess, localessIntegration }; // (options: LocalessOptions) => AstroIntegration; in astro.config.mjs; takes no token
export { localessClient }; // (options: LocalessClientOptions) => LocalessClient; in a file only the server loads

export { localessTokenType }; // (token) => 'public' | 'preview' | 'management' | undefined, from its prefix
export { localessTokenProblem }; // (token, { version?, browser?, … }) => why it cannot be used (a Preview token in a browser, a Management token, no prefix, drafts with a Public token), or undefined
export type { LocalessTokenType };
export { LocalessApiError }; // status, statusText, url, body, hint, attempts
export { LocalessNetworkError }; // Localess could not be reached, or your `signal` cancelled the call: url, hint, cause, attempts, aborted

export type { LocalessOptions }; // localess()'s options: the space, the components, Visual Editor sync
export type { LocalessClient, LocalessClientOptions }; // what localessClient() returns and takes
export type { ContentFetchParams, LinksFetchParams, TranslationFetchParams }; // the params of the client's methods
export type { ICache, LocalessRetryOptions, LocalessFetchInit }; // its `cache`, `retry` and `fetchInit` options

// Rendering (docs/components.md)
export { localessEditable }; // (block) => { 'data-ll-id', 'data-ll-schema' }: spread onto a schema component's root
export { localessEditableField }; // <T>(name) => { 'data-ll-field': name }: spread onto an element
export { schemaTypeName }; // (id) => string: 'hero-section' -> 'HeroSection', how files and _schema are matched
export type { LocalessSchemaProps }; // { data: T, links?, references?, assets?, locale? }: your schema components' props
export type { LocalessComponentProps }; // LocalessComponent's own props

// Links, references, assets, rich text (docs/content-helpers.md)
export { findLink }; // (links, link) => string; from @localess/model
export { findReference }; // <T>(references, reference) => Content<T> | undefined; from @localess/model
export { findAsset }; // (assets, asset) => AssetMetadata | undefined; from @localess/model
export { resolveAsset }; // (asset, params?) => string: a rendition URL, on the server and in the browser
export { resolveAssetOriginal }; // (asset) => string: the uploaded bytes, inline
export { resolveAssetDownload }; // (asset) => string: the uploaded bytes, as a download
export { renderRichTextToHtml }; // (content, { renderers?, attributes?, assetLink? }) => string
export { renderLocalessRichTextToHtml }; // the same function, older name
export { escapeHtml, escapeAttr, sanitizeUrl }; // for the string `renderers` of renderRichTextToHtml; from @localess/richtext
export type { LocalessRichTextRenderers }; // LocalessRichTextRenderers<string>: renderRichTextToHtml's `renderers`; from @localess/richtext
export type { LocalessRichTextHtmlOptions }; // { renderers?, attributes?, assetLink? }: renderRichTextToHtml's second argument; from @localess/richtext
export type { LocalessAstroRichTextComponents }; // `components` of LocalessRichText: node or mark type => LocalessAstroRichTextComponent
export type { LocalessAstroRichTextComponent }; // <TProps>: the default export of an .astro file
export type { LocalessRichTextComponentProps }; // the props of each type's component: LocalessRichTextComponentProps['link']; from @localess/richtext
export type { LocalessRichTextAttributes }; // the `attributes` option: attributes to add to the default elements, per type; from @localess/richtext
export type { LocalessRichTextAssetLink }; // the `assetLink` option: (asset: ContentAsset) => string; from @localess/richtext
export type { LocalessRichTextInput, LocalessRichTextDocument, LocalessRichTextNode, LocalessRichTextMark }; // from @localess/richtext

// Visual Editor (docs/visual-editor.md)
export { getLivePayload }; // <T>(Astro, documentId) => Promise<LiveEdit, or {}>: the document's unsaved edit, with livePreview; `data` is a T
export { applyLiveEdit }; // (content, edit) => content with the edit's data, links, references and assets
export { handleLocalessMessage }; // (event) => Promise<void>: livePreview's browser side; the integration calls it
export { loadLocalessSync }; // (origin, { debug?, sdk? }?) => Promise<void>: in the browser, inside an iframe
export { isBrowser, isIframe }; // () => boolean
export type { LocalessSync }; // window.localess: on(events, callback), …
export type { EventToApp, EventToAppType, EventToAppOf, EventCallback }; // editor events; from @localess/live-preview
export type { LiveEdit }; // what an input or change event carries: { data, links?, references?, assets? }
```

It also exports every type of `@localess/model`, unchanged: `Content`, `ContentData`, `ContentDataSchema`, `ContentMetadata`,
`ContentAsset`, `ContentLink`, `ContentReference`, `ContentRichText`, `Links`, `References`, `Assets`, `AssetMetadata`,
`AssetTransformParams`, `Translations`, `Locale`, `Space`, and the schema wire types.

The client `localessClient()` returns has `getContentBySlug`, `getContentById`, `getLinks`, `getTranslations`, `assetLink`,
`assetOriginalLink`, `assetDownloadLink` and `syncScriptUrl`. Its options, errors, caching and retries are those of `@localess/client`,
whose own docs ship in its package.

## The components

`.astro` files, each a default export from its own path (`docs/components.md`):

| Path                                      | Props                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| `@localess/astro/LocalessDocument.astro`  | `document: Content`                                                                        |
| `@localess/astro/LocalessComponent.astro` | `LocalessComponentProps`: `data`, `links?`, `references?`, `assets?`, `locale?`, any other |
| `@localess/astro/LocalessRichText.astro`  | `content: LocalessRichTextInput`, `components?`, `attributes?`, `assetLink?`               |

## The integration's entry points

`@localess/astro/middleware` (the `livePreview` middleware, exporting `onRequest`) and `@localess/astro/toolbarApp` (the dev toolbar app, a
default export) are added by `localess()` itself, by name. Do not import them.
