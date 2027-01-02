# @localess/astro — contributor notes

Astro integration for Localess: the `localess()` integration (component registry, asset URLs, Visual Editor sync), `localessClient()`, the
`.astro` components `LocalessDocument`, `LocalessComponent` and `LocalessRichText`, asset and live-preview helpers, and rich text. Built
with Vite in library mode; the `.astro` files are copied to `dist/components/` as they are. Peer dependency: Astro `^6.0.0 || ^7.0.0`. Its
architecture follows `@storyblok/astro`'s ([ADR 006](decisions/006-astro-integration-architecture.md)).

**The user-facing reference is not here.** It ships inside the npm package and lives in [`packages/astro/docs/`](../packages/astro/docs),
indexed by [`packages/astro/AGENTS.md`](../packages/astro/AGENTS.md) (ADR 014). Change the API docs there, not in this file, so there is one
copy:

| Topic                                                                                                             | File                                                              |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `localess()`, `localessClient()` and their options, tokens, generated types                                       | [`setup.md`](../packages/astro/docs/setup.md)                     |
| SSR and SSG, each with a complete example; why there is no SPA                                                    | [`astro.md`](../packages/astro/docs/astro.md)                     |
| Locales, translations, missing pages, drafts, caching                                                             | [`fetching.md`](../packages/astro/docs/fetching.md)               |
| `LocalessDocument`, `LocalessComponent`, the registry and which schema a file serves, schema components, fallback | [`components.md`](../packages/astro/docs/components.md)           |
| `livePreview`, `enableSync`, `getLivePayload`, framing, the dev toolbar                                           | [`visual-editor.md`](../packages/astro/docs/visual-editor.md)     |
| `findLink`, `findReference`, `findAsset`, `resolveAsset*`, rich text                                              | [`content-helpers.md`](../packages/astro/docs/content-helpers.md) |
| Every export                                                                                                      | [`api-reference.md`](../packages/astro/docs/api-reference.md)     |

`node scripts/verify-agent-docs.mjs astro` (after `npm run build:astro`) fails when a link or anchor breaks, a doc file is missing from the
index, the inlined part of `AGENTS.md` goes over 4096 bytes, an export is not mentioned anywhere in the docs, or a subpath of `exports` is
never named.

## Source layout

| Path                              | What it is                                                                                                                                                  |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`                    | The `@localess/astro` entry point, and the sanctioned pass-through of `LocalessApiError`, `LocalessNetworkError` and the `@localess/live-preview` utilities |
| `src/client.ts`                   | `localessClient()`: the client's own, printing how it is configured                                                                                         |
| `src/lib/localess-integration.ts` | `localess()` / `localessIntegration()`: registers the Vite plugins, defines where assets are, injects scripts, adds the middleware and the toolbar app      |
| `src/lib/print-config.ts`         | Prints the configuration in the terminal for `astro dev` and a build, without a `node:` import: Vite reads the package for the browser too                  |
| `src/lib/helpers.ts`              | `getLivePayload`, `resolveAsset*`                                                                                                                           |
| `src/vite-plugins/`               | `virtual:localess-options` (the `spaceId`, for the middleware), `virtual:import-localess-components` (the registry)                                         |
| `src/components/`                 | The four `.astro` components                                                                                                                                |
| `src/live-preview/`               | `handleLocalessMessage` (browser, morphdom) and the `@localess/astro/middleware` entry point                                                                |
| `src/dev-toolbar/`                | The `@localess/astro/toolbarApp` entry point                                                                                                                |
| `src/utils/`                      | `index.ts`, the client functions this package's own files need, and the path helpers                                                                        |
| `src/models/`                     | The type boundary to the root packages, and `LocalessOptions` (CLAUDE.md rule 7)                                                                            |
| `src/richtext.ts`                 | The package's one runtime import of `@localess/richtext`                                                                                                    |
| `src/import-boundary.test.ts`     | Fails when a new file imports `@localess/client`, or a model type through it                                                                                |

Import boundaries and the step-by-step for adding a component, an integration option or an entry point are in
[`packages/astro/CONTRIBUTING.md`](../packages/astro/CONTRIBUTING.md).

## Design decisions

- **The setup and the client are two calls** (since 5.0.0, [ADR 001](decisions/001-server-side-only.md)). `localess()` takes no token. The
  app creates its client in a file of its own, with a token from `astro:env/server`: read when the server starts, in no build output, and
  Astro fails a build whose browser code imports it. Before, `localess()` wrote the client and its token into the server bundle, and set it
  on `globalThis` in a `page-ssr` script, which only pages run: an endpoint had no client until some page had been rendered.
- **`resolveAsset()` reads a Vite `define`**, `__LOCALESS_ASTRO_ASSET_PATH__`, set by the integration. It is there in every place the app's
  code runs, whatever runs first: pages, endpoints, middleware, `<script>` tags and hydrated components, for which it threw before. In
  `astro dev`, Vite sets it as a global of the page, since it does not replace it in the packages it bundles ahead.
- **Generated code imports `@localess/astro` only**, never `@localess/client`: it runs in the consumer's project, where a strict package
  manager may not resolve a transitive dependency.
- **`componentsDir` has no default; files match by schema type name** (ADR 016,
  [decisions/016-component-folders.md](decisions/016-component-folders.md)). The plugin globs `<componentsDir>/**/*.astro` eagerly, `.astro`
  only: a framework component rendered through a variable cannot take `client:*`. The registry is a `Proxy` that looks every key up through
  `schemaTypeName` (imported from `@localess/astro` by the generated code); a `components` entry wins over a file silently, and two files
  with one name keep the first in path order and warn. The fallback is a separate export, `localessFallbackComponent`, so no schema id
  reaches it, and its own file is left out of the folder. Values are loaders, and static imports are read through a getter to avoid a
  temporal-dead-zone error when many components import each other.
- **A missing component never throws at render**: a schema added in Localess after the build must not fail the page. A `components` or
  `fallbackComponent` path that does not resolve always fails the build.
- **Two sync tiers.** `enableSync` reloads on `save`/`publish`/`unpublish` and ignores `input`/`change` (the editor sends `change` on
  connect, so reloading on it loops). `livePreview` POSTs to the page the latest edit of every document edited since it loaded
  (`{ edits: { [documentId]: { data, links?, references?, assets? } }, spaceId }`, since the server keeps nothing between requests and an
  edit sent alone would undo the others); the middleware accepts it only same-origin (`Sec-Fetch-Site`) with the configured `spaceId` (the
  editor's iframe URL carries no query parameter to check), and `getLivePayload` returns the edit of the `documentId` it is given, which the
  page applies with `applyLiveEdit`. morphdom keys on `data-ll-id` and keeps the sync script's snackbar container and `ll-hover-highlight`
  class.
- **Rich text renders as Astro components, not `set:html`** (since 5.0.0), so `components` takes `.astro` files with their own styles,
  scripts and islands. `buildRichTextTree` from `@localess/richtext` decides what to render; `RichTextNodes.astro` walks it. 1,000
  paragraphs with a link and bold text take about 20 ms, against 2 ms as one string.
- **`LocalessDocument` has no unit test**, and `LocalessComponent`'s mocks the `virtual:*` modules, which resolve only inside a real Astro
  build: `AstroContainer` cannot add Vite plugins. Verify changes to both against `playgrounds/astro-ssr` and `playgrounds/astro-ssg`.
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md)), which replaced the `SKILL.md` of
  4.x.

## History

- **Changed in v4:** `componentNaming` defaults to `'exact'` (it was camelCase), and the asset `download` parameter became
  `resolveAssetDownload`.
- **Changed in v5:** `componentNaming`, `toCamelCase()` and `normalizeComponentKey` are removed (files match by schema type name),
  `componentsDir` has no default, and `enableFallbackComponent` with `customFallbackComponent` became one option, `fallbackComponent`, a
  path or `false`, with no built-in component.
