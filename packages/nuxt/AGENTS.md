# `@localess/nuxt`: guide for coding agents

Nuxt 4 module for the Localess headless CMS: configured from `nuxt.config.ts`, it registers your
schema components from a folder, gives server code a client that fetches, and turns on live
editing in the Localess Visual Editor. The components and composables it registers are
`@localess/vue`'s. This guide and the `docs/` folder next to it ship with the package, so they
describe the installed version. Prefer them to what you remember. Paths in this file, such as
`docs/setup.md`, are relative to the folder that holds it: the installed package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Pick the import first

| You need | Import from |
|---|---|
| The module | `modules: ['@localess/nuxt']` and the `localess` key in `nuxt.config.ts` |
| `LocalessDocument`, `LocalessComponent`, `LocalessRichText`, `useLocalessSync`, `resolveAsset`, `localessEditable`, `localessEditableField`, `findLink`, `findReference`, `findAsset`, rich text composables | nothing: auto-imported |
| The client that fetches, in `server/` code | `useLocalessServerClient` from `#localess/server` |
| `localessClient`, `localessSyncOnDocument`, `LocalessApiError`, `LocalessSchemaProps`, `Content` and other types | `@localess/vue`, installed next to this module |

## Rules

- **Set `token` and fetch on the server.** Only `useLocalessServerClient()` reads it, so it can be
  a Preview token (`prv_…`), which reads drafts. The module gives the browser no token. Only an SPA (`ssr: false`, static host) creates its own `localessClient()` there, with a Public token (`pub_…`). The build
  fails for a Management token (`mgt_…`, `@localess/cli` only) and for `version: 'draft'` with a Public
  token.
- **Do not call `defineLocaless()` from `@localess/vue`:** the module does it.
- **Fetch in a server route with `useLocalessServerClient()`**, then `useFetch` or `useAsyncData` in
  the page. Never call it in components that run in the browser: it throws there.
- **A schema component is a `.vue` file in `componentsDir`** (set it: no default), matched by type
  name: `hero-banner.vue` serves `HeroBanner`. Render them with `LocalessComponent`, not by name.
- **Type schema components with `defineProps<LocalessSchemaProps<T>>()`, and pass `links`,
  `references`, `assets` and `locale` to every nested `LocalessComponent`.** Fetch with
  `resolveLink: true` (and `resolveReference`, `resolveAsset` as needed), or `findLink` returns
  `/not-found`. With the locale in the URL,
  prefix content links only, and answer 404 for a locale not in your own list: Localess serves the
  default locale for one it does not know.
- **A missing slug throws `LocalessApiError` with `status === 404`:** turn it into
  `createError({ statusCode: 404 })` and rethrow every other error. A slug starts and ends without `/`.
- **The preview deployment** (the one the Visual Editor opens) sets `version: 'draft'`,
  `enableSync: true` and `cacheTTL: false` in `nuxt.config.ts`; server routes pass no `version`.
  Switch on a variable of your own, not `NODE_ENV`.
- **Asset URLs:** `resolveAsset(data.image)` in components, for an `asset` field; it needs no token.
- **Type content from one source:** `npx @localess/cli type generate` writes
  `.localess/localess.d.ts`; with schemas in code, use `InferContent` from `@localess/schema`.

## Docs

Start with `docs/nuxt.md`, then open only what the task needs.

| File | Read it to |
|---|---|
| `docs/nuxt.md` | build a page: complete SSR, SSG (`nuxt generate`) and SPA (`ssr: false`) examples |
| `docs/setup.md` | install; every module option; the token; runtime config and environment variables |
| `docs/fetching.md` | `useLocalessServerClient()`, caching, slugs, locales, 404s, links, translations |
| `docs/components.md` | register schema components and which schema a file serves, overrides, a fallback; render with `LocalessDocument`; write a schema component; DevTools |
| `docs/content-helpers.md` | resolve links with `findLink`; `findReference`; asset URLs and `findAsset`; rich text, Markdown |
| `docs/visual-editor.md` | turn on live editing; a preview deployment; drafts; the environment URL in Localess; let the editor frame your site; clicks there; sync events |
| `docs/api-reference.md` | look up every export, auto-import and option |
