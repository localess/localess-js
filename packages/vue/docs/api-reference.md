# Exports

## `@localess/vue`

```typescript
// Setup (docs/setup.md)
export { Localess }; // Vue plugin: app.use(Localess, options); options: client options (token optional) + components, fallbackComponent, enableSync
export { useLocaless }; // () => LocalessClient: the plugin's client; throws without the plugin, or when it has no token
export { LOCALESS_INJECTION_KEY }; // the InjectionKey<LocalessClient> the plugin provides (with a token), for inject() of your own
export { useLocalessAssets }; // () => LocalessAssets: assetLink, assetOriginalLink, assetDownloadLink; needs no token
export { LOCALESS_ASSETS_INJECTION_KEY }; // the InjectionKey<LocalessAssets> the plugin always provides
export type { LocalessAssets }; // the asset URL builders, also part of LocalessClient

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

// The client, for server-only code (docs/ssr.md)
export { localessClient }; // (LocalessClientOptions) => LocalessClient, from @localess/client
export type { LocalessClient, LocalessClientOptions };
export { LocalessApiError }; // thrown for an HTTP error; status === 404 for a missing page

// Tokens (docs/setup.md), from @localess/client
export { localessTokenType }; // (token) => 'public' | 'preview' | 'management' | undefined, from its prefix
export { localessTokenProblem }; // (token, { runtime, version?, dangerouslyAllowPreviewTokenInBrowser? }) => why it cannot be used there, or undefined
export { localessTokenWarning }; // (token, options) => the warning for a Preview token allowed in the browser, or undefined
export { logLocalessConfig }; // (config, log?) => void: prints a package's configuration; for @localess/nuxt, an app does not call it
export type { LocalessTokenType, LocalessRuntime, LocalessTokenCheckOptions };

// Schema names (docs/vite-plugin.md)
export { schemaTypeName }; // (id: string) => string: 'hero-banner' -> 'HeroBanner', how the Vite plugin matches files
```

It also exports every type of `@localess/model`, unchanged: `Content`, `ContentData`, `ContentDataSchema`, `ContentMetadata`,
`ContentAsset`, `ContentLink`, `ContentReference`, `ContentRichText`, `Links`, `References`, `Assets`, `AssetMetadata`,
`AssetTransformParams`, `Translations`, `Locale`, `Space`, and the schema wire types.

The client the plugin and `localessClient` return has `getContentBySlug`, `getContentById`, `getLinks`, `getTranslations`, `assetLink`,
`assetOriginalLink`, `assetDownloadLink` and `syncScriptUrl`. Its options, errors, caching and retries are those of `@localess/client`,
whose own docs ship in its package.

## `@localess/vue/vite`

```typescript
export { localess }; // (options: LocalessOptions) => Plugin[]
export type { LocalessOptions }; // { componentsDir?, components? }
export { VIRTUAL_LOCALESS_VUE_COMPONENTS_MODULE_ID }; // 'virtual:localess-vue-components'

// @localess/vue/vite/virtual-modules — add to tsconfig compilerOptions.types
declare module 'virtual:localess-vue-components' {
  export const localessComponents: Record<string, Component>;
}
```

The virtual module exports `localessComponents`, the registry to pass as the plugin's `components` (`docs/vite-plugin.md`).
