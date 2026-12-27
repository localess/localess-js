# @localess/nuxt — contributor notes

Nuxt 4 module wrapping `@localess/vue` (ADR 011): it reads the `localess` key of `nuxt.config.ts`, writes the public options to
`runtimeConfig.public.localess` and the token to `runtimeConfig.localess`, calls `@localess/vue`'s `defineLocaless()`, generates the
component registry from `componentsDir`, auto-imports the components and composables, provides `useLocalessServerClient()` through
`#localess/server`, and adds a DevTools tab in development.

**The user-facing reference is not here.** It ships inside the npm package and lives in [`packages/nuxt/docs/`](../packages/nuxt/docs),
indexed by [`packages/nuxt/AGENTS.md`](../packages/nuxt/AGENTS.md) (ADR 014). Change the API docs there, not in this file, so there is one
copy:

| Topic                                                                                       | File                                                             |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Install, options, the token, runtime config variables                                       | [`setup.md`](../packages/nuxt/docs/setup.md)                     |
| SSR, SSG and SPA, each with a complete example                                              | [`nuxt.md`](../packages/nuxt/docs/nuxt.md)                       |
| `useLocalessServerClient()`, caching, slugs, locales, 404s, links, translations             | [`fetching.md`](../packages/nuxt/docs/fetching.md)               |
| Registration, which schema a file serves, overrides, DevTools, rendering, schema components | [`components.md`](../packages/nuxt/docs/components.md)           |
| `findLink`, `findReference`, `findAsset`, assets, rich text                                 | [`content-helpers.md`](../packages/nuxt/docs/content-helpers.md) |
| Preview deployment, drafts, CSP, sync events                                                | [`visual-editor.md`](../packages/nuxt/docs/visual-editor.md)     |
| Exports, auto-imports, every option                                                         | [`api-reference.md`](../packages/nuxt/docs/api-reference.md)     |

`node scripts/verify-agent-docs.mjs nuxt` (after `npm run build:nuxt`) fails when a link or anchor breaks, a doc file is missing from the
index, the inlined part of `AGENTS.md` goes over 4096 bytes, or an export is not mentioned anywhere in the docs.

The docs must stand alone: a Nuxt user may read them without `@localess/vue`'s, so they repeat what a Nuxt app needs of the components, rich
text and sync API, and name `@localess/vue` rather than link into it. A change to those in `@localess/vue` usually needs a matching line
here.

## Source layout

| Path                    | What it is                                                                                                              |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `src/module.ts`         | The module: validation, runtime config split, registry template, auto-imports, `#localess/server` alias, DevTools route |
| `src/types.ts`          | `ModuleOptions`, `PublicModuleOptions`, `PrivateModuleOptions`                                                          |
| `src/runtime/plugin.ts` | Calls `defineLocaless()` from `@localess/vue` with the public options and the generated registry                        |
| `src/runtime/server/`   | `useLocalessServerClient()`, memoised per server process                                                                |
| `src/registry.ts`       | Which components are registered: overrides, collisions, the build warning                                               |
| `src/devtools.ts`       | The DevTools payload and page                                                                                           |

Adding a module option step by step: [`packages/nuxt/CONTRIBUTING.md`](../packages/nuxt/CONTRIBUTING.md).

## Design decisions

- **One token, for the server.** `token` goes to the private runtime config only; `module.setup.test.ts` asserts nothing private reaches
  `runtimeConfig.public`. The public `token` option of 4.x is gone (since 5.0.0): only an SPA (`ssr: false`, static host) creates its own
  `localessClient()` in the browser, with a Public token. → [ADR 011](decisions/011-nuxt-module-depends-on-vue.md)
- **The registry is generated with static imports**, not `import.meta.glob`: the glob that `@localess/vue/vite` emits resolves against the
  Vite root, which differs between Nuxt's client and Nitro builds and cannot express a Windows absolute path.
- **Components from the folder are matched by schema type name** (ADR 016,
  [decisions/016-component-folders.md](decisions/016-component-folders.md)), as in `@localess/vue/vite`, and none of it reaches
  `runtimeConfig`. The module also follows Nuxt's own conventions: aliases in `componentsDir`, `isIgnored()`, mode suffixes with
  `createClientOnly` for `.client.vue`, and a `components:extend` hook that keeps the folder's files out of Nuxt's global components.
- **The runtime plugin calls `defineLocaless()` on both sides**, with no token: it holds the component registry and the asset address.
  Nitro's server routes do not run it, so there a URL comes from `useLocalessServerClient().assetLink()`, not `resolveAsset()`.
- **`version` and `cacheTTL` apply to the server client alone**, from the private runtime config, which `NUXT_LOCALESS_VERSION` and
  `NUXT_LOCALESS_CACHE_TTL` replace at run time: `nuxt-ssr` shows drafts from the same build that way. An unset `version` arrives as `''`
  (Nuxt keeps every key overridable), so the server client passes on `'draft'` only.
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md)), which replaced the `SKILL.md` of
  4.x.
- **Not yet on nuxt.com/modules.** The `nuxt-module` keyword helps npm search only; the module list is changed by a pull request to
  `nuxt/modules`, planned after 5.0.0 is published ([roadmap/nuxt-modules-listing.md](roadmap/nuxt-modules-listing.md)).
