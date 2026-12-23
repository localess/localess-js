# Exports

## `@localess/vue`

```typescript
// Setup (docs/setup.md)
export { defineLocaless }; // (LocalessOptions) => void: sets up rendering, in main.ts; no token
export type { LocalessOptions }; // { origin, spaceId, components?, fallbackComponent?, enableSync?, debug? }
export { localessClient }; // (LocalessClientOptions) => LocalessClient: fetches; prints its configuration in development
export type { LocalessClient, LocalessClientOptions };
export type { ContentFetchParams, LinksFetchParams, TranslationFetchParams }; // the params of the client's methods
export type { ICache, LocalessRetryOptions, LocalessFetchInit }; // its `cache`, `retry` and `fetchInit` options
export { LocalessApiError }; // thrown for an HTTP error; status === 404 for a missing page
export { LocalessNetworkError }; // Localess could not be reached, or your `signal` cancelled the call: url, hint, cause, attempts, aborted

// Rendering (docs/components.md)
export { LocalessDocument }; // <LocalessDocument :document="content" />: a page, with live edits
export { LocalessComponent }; // <LocalessComponent :data :links :references :assets :locale />: one block
export { localessEditable }; // (data) => { 'data-ll-id', 'data-ll-schema' }
export { localessEditableField }; // <T>(name) => { 'data-ll-field' }
export type { LocalessDocumentProps }; // { document: Content<T> }
export type { LocalessComponentProps }; // { data: T, links?, references?, assets?, locale? }
export type { LocalessSchemaProps }; // the same props, for your schema components: defineProps<LocalessSchemaProps<T>>()

// Visual Editor (docs/visual-editor.md)
export { localessSyncOnDocument }; // <T>(documentId, (data: T, event) => void) => unsubscribe
export { applyLiveEdit }; // (content, event) => content with the edit's data, links, references and assets
export { useLocalessSync }; // (event | events) => Ref<event | undefined>
export type { EventToAppType }; // the event names: 'input' | 'change' | 'save' | ...
export type { EventToAppOf }; // <T>: the event object for the names T
export type { LiveEdit }; // what an input or change event carries: { data, links?, references?, assets? }

// Content helpers (docs/content-helpers.md)
export { findLink }; // (links, link) => href; from @localess/model
export { findReference }; // <T>(references, reference) => Content<T> | undefined
export { findAsset }; // (assets, asset) => AssetMetadata | undefined
export { resolveAsset }; // (asset, params?) => URL of a rendition; needs no token, '' for an empty field
export { resolveAssetOriginal, resolveAssetDownload }; // (asset) => URL of the uploaded bytes, to show or to save
export { LocalessRichText }; // <LocalessRichText :content :components :attributes :asset-link />
export { useLocalessRichText }; // (content, options?) => ComputedRef<VNodeChild>
export { useLocalessRichTextHtml }; // (content, options?) => ComputedRef<string>
export { renderRichText }; // (content, options?) => VNodeChild
export { renderRichTextToHtml }; // (content, options?) => string
export { escapeHtml, escapeAttr, sanitizeUrl }; // for string renderers
export type { LocalessVueRichTextComponents }; // the `components` map: type to Vue component
export type { LocalessRichTextComponentProps }; // the props a component gets per type; from @localess/richtext
export type { LocalessRichTextInput }; // the `content` of LocalessRichText; from @localess/richtext
export type { LocalessRichTextAssetLink }; // the `assetLink` option: (asset: ContentAsset) => string; from @localess/richtext
export type { LocalessVueRichTextOptions }; // { components?, attributes?, assetLink? }
export type { LocalessRichTextHtmlOptions }; // { renderers?, attributes?, assetLink? } of the HTML forms; from @localess/richtext
export type { LocalessVueRichTextAttributes }; // the `attributes` option: attributes to add to the default elements, per type

// Tokens (docs/setup.md), from @localess/client
export { localessTokenType }; // (token) => 'public' | 'preview' | 'management' | undefined, from its prefix
export { localessTokenProblem }; // (token, { version?, browser?, … }) => why it cannot be used (a Preview token in a browser, a Management token, no prefix, drafts with a Public token), or undefined
export { logLocalessConfig }; // (config, log?) => void: prints a package's configuration; for @localess/nuxt, an app does not call it
export type { LocalessTokenType };

// Schema names (docs/vite-plugin.md)
export { schemaTypeName }; // (id: string) => string: 'hero-banner' -> 'HeroBanner', how the Vite plugin matches files
```

It also exports every type of `@localess/model`, unchanged: `Content`, `ContentData`, `ContentDataSchema`, `ContentMetadata`,
`ContentAsset`, `ContentLink`, `ContentReference`, `ContentRichText`, `Links`, `References`, `Assets`, `AssetMetadata`,
`AssetTransformParams`, `Translations`, `Locale`, `Space`, and the schema wire types.

The client `localessClient` returns has `getContentBySlug`, `getContentById`, `getLinks`, `getTranslations`, `assetLink`,
`assetOriginalLink`, `assetDownloadLink` and `syncScriptUrl`. Its options, errors, caching and retries are those of `@localess/client`,
whose own docs ship in its package.

## `@localess/vue/vite`

```typescript
export { localess }; // (options: LocalessOptions) => Plugin[]
export type { LocalessOptions }; // { componentsDir?, components? }: the plugin's, not those of defineLocaless()
export { VIRTUAL_LOCALESS_VUE_COMPONENTS_MODULE_ID }; // 'virtual:localess-vue-components'

// @localess/vue/vite/virtual-modules — add to tsconfig compilerOptions.types
declare module 'virtual:localess-vue-components' {
  export const localessComponents: Record<string, Component>;
}
```

The virtual module exports `localessComponents`, the registry to pass to `defineLocaless()` as `components` (`docs/vite-plugin.md`).
