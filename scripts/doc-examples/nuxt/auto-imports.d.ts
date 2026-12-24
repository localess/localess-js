/** What Nuxt imports by itself, and what `@localess/nuxt` adds to it (`AUTO_IMPORTED_COMPOSABLES` in its `module.ts`). */
declare global {
  const computed: typeof import('vue').computed;
  const ref: typeof import('vue').ref;
  const shallowRef: typeof import('vue').shallowRef;
  const watch: typeof import('vue').watch;
  const onMounted: typeof import('vue').onMounted;
  const onScopeDispose: typeof import('vue').onScopeDispose;

  const createError: typeof import('nuxt/app').createError;
  const defineNuxtPlugin: typeof import('nuxt/app').defineNuxtPlugin;
  const useAsyncData: typeof import('nuxt/app').useAsyncData;
  const useFetch: typeof import('nuxt/app').useFetch;
  const useRoute: typeof import('nuxt/app').useRoute;
  const useRuntimeConfig: typeof import('nuxt/app').useRuntimeConfig;
  const defineNuxtConfig: typeof import('nuxt/config').defineNuxtConfig;

  const defineEventHandler: typeof import('h3').defineEventHandler;
  const getQuery: typeof import('h3').getQuery;
  const getRouterParam: typeof import('h3').getRouterParam;

  const findAsset: typeof import('@localess/vue').findAsset;
  const findLink: typeof import('@localess/vue').findLink;
  const findReference: typeof import('@localess/vue').findReference;
  const resolveAsset: typeof import('@localess/vue').resolveAsset;
  const resolveAssetOriginal: typeof import('@localess/vue').resolveAssetOriginal;
  const resolveAssetDownload: typeof import('@localess/vue').resolveAssetDownload;
  const useLocalessSync: typeof import('@localess/vue').useLocalessSync;
  const useLocalessRichText: typeof import('@localess/vue').useLocalessRichText;
  const useLocalessRichTextHtml: typeof import('@localess/vue').useLocalessRichTextHtml;
  const renderRichText: typeof import('@localess/vue').renderRichText;
  const renderRichTextToHtml: typeof import('@localess/vue').renderRichTextToHtml;
  const localessEditable: typeof import('@localess/vue').localessEditable;
  const localessEditableField: typeof import('@localess/vue').localessEditableField;

  /** From `@nuxtjs/i18n`, which is not installed here. */
  const useI18n: () => any;
  const useLocalePath: () => any;

  /** The composable `nuxt.md` has the reader write in `app/composables/`. */
  const useBrowserClient: () => import('@localess/vue').LocalessClient;
}

/** The same functions in a template. */
declare module 'vue' {
  interface ComponentCustomProperties {
    findAsset: typeof import('@localess/vue').findAsset;
    findLink: typeof import('@localess/vue').findLink;
    findReference: typeof import('@localess/vue').findReference;
    resolveAsset: typeof import('@localess/vue').resolveAsset;
    resolveAssetOriginal: typeof import('@localess/vue').resolveAssetOriginal;
    resolveAssetDownload: typeof import('@localess/vue').resolveAssetDownload;
    localessEditable: typeof import('@localess/vue').localessEditable;
    localessEditableField: typeof import('@localess/vue').localessEditableField;
  }
}

/** What Nuxt generates from the modules and the `runtimeConfig` of `nuxt.config.ts`. */
declare module 'nuxt/schema' {
  interface NuxtConfig {
    localess?: import('@localess/nuxt').ModuleOptions;
    i18n?: object;
  }
  interface PublicRuntimeConfig {
    localess: { origin: string; spaceId: string; preview: boolean };
    localessToken: string;
  }
}

export {};
