# Exports, auto-imports and options

## `@localess/nuxt`

```typescript
export default                      // the Nuxt module: modules: ['@localess/nuxt']
export type { ModuleOptions }       // the `localess` key of nuxt.config.ts (docs/setup.md)
export type { PublicModuleOptions } // runtimeConfig.public.localess: { origin, spaceId, token?, enableSync, debug }
export type { PrivateModuleOptions } // runtimeConfig.localess: { serverToken?, version?, cacheTTL? }

// Used by the module and its tests; not for app code
export { generateComponentsTemplate } // builds the component registry module from the discovered files
export { resolveComponentsDir }       // resolves componentsDir's aliases (`~`, `@`, `~~`) from the project root
export { resolveComponentPath }       // resolves a `components` or `fallbackComponentPath` path; fails when it does not exist
```

## `#localess/server` (also `@localess/nuxt/server`)

```typescript
export { useLocalessServerClient }; // () => LocalessClient with serverToken; server only (docs/fetching.md)
```

The alias works in `server/` code and in server-only app code. The client is created on first use and kept for the life of the server
process.

## Auto-imported

From `@localess/vue`, with no import statement:

| Name                                             | Kind                                                                              | Docs                      |
| ------------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------- |
| `LocalessDocument`                               | component                                                                         | `docs/components.md`      |
| `LocalessComponent`                              | component                                                                         | `docs/components.md`      |
| `LocalessRichText`                               | component                                                                         | `docs/content-helpers.md` |
| `useLocaless`                                    | composable: the Public-token client; throws without `token`                       | `docs/fetching.md`        |
| `useLocalessAssets`                              | composable: `assetLink`, `assetOriginalLink`, `assetDownloadLink`; needs no token | `docs/content-helpers.md` |
| `useLocalessSync`                                | composable: a `Ref` of the latest editor event                                    | `docs/visual-editor.md`   |
| `useLocalessRichText`, `useLocalessRichTextHtml` | composables: rich text as VNodes or HTML                                          | `docs/content-helpers.md` |
| `renderRichText`, `renderRichTextToHtml`         | functions: rich text, once                                                        | `docs/content-helpers.md` |
| `localessEditable`, `localessEditableField`      | functions: editor attributes                                                      | `docs/components.md`      |
| `findLink`                                       | function: a link field to an href                                                 | `docs/content-helpers.md` |
| `findReference`, `findAsset`                     | functions: the referenced document, the asset metadata, or `undefined`            | `docs/content-helpers.md` |

Import everything else from `@localess/vue`: `localessSyncOnDocument`, `applyLiveEdit`, `LocalessApiError`, `escapeHtml`, `escapeAttr`,
`sanitizeUrl`, `schemaTypeName`, the types (`LocalessSchemaProps`, `Content`, `Links`, …). Its own docs ship in its package.

## Options

| Option                                  | Type                     | Default                 | Runtime config | Variable at run time                                              |
| --------------------------------------- | ------------------------ | ----------------------- | -------------- | ----------------------------------------------------------------- |
| `origin`                                | `string`                 | required                | public         | `NUXT_PUBLIC_LOCALESS_ORIGIN`                                     |
| `spaceId`                               | `string`                 | required                | public         | `NUXT_PUBLIC_LOCALESS_SPACE_ID`                                   |
| `token`                                 | `string`                 |                         | public         | `NUXT_PUBLIC_LOCALESS_TOKEN`                                      |
| `dangerouslyAllowPreviewTokenInBrowser` | `boolean`                | `false`                 | public         | `NUXT_PUBLIC_LOCALESS_DANGEROUSLY_ALLOW_PREVIEW_TOKEN_IN_BROWSER` |
| `serverToken`                           | `string`                 |                         | private        | `NUXT_LOCALESS_SERVER_TOKEN`                                      |
| `version`                               | `'draft'`                | published               | private        | set in `nuxt.config.ts`                                           |
| `enableSync`                            | `boolean`                | `false`                 | public         | `NUXT_PUBLIC_LOCALESS_ENABLE_SYNC`                                |
| `debug`                                 | `boolean`                | `false`                 | public         | `NUXT_PUBLIC_LOCALESS_DEBUG`                                      |
| `cacheTTL`                              | `number \| false`        | `300`                   | private        | `NUXT_LOCALESS_CACHE_TTL`                                         |
| `componentsDir`                         | `string`                 | none: no folder is read |                | build time only                                                   |
| `components`                            | `Record<string, string>` | `{}`                    |                | build time only                                                   |
| `fallbackComponentPath`                 | `string`                 |                         |                | build time only                                                   |
| `devtools`                              | `boolean`                | `true`                  |                | development only                                                  |
