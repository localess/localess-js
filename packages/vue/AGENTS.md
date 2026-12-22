# `@localess/vue`: guide for coding agents

Vue 3 integration for the Localess headless CMS: it renders Localess content with your Vue components,
edits it live in the Localess Visual Editor, and renders rich text. This guide and the `docs/` folder
next to it ship with the package, so they describe the installed version. Prefer them to what you
remember: earlier majors had different APIs. Paths in this file, such as `docs/setup.md`, are relative
to the folder that holds it: the installed package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Pick the entry point first

| You are writing | Import from |
|---|---|
| A Nuxt app | `@localess/nuxt` instead: it wraps this package and sets it up from `nuxt.config.ts` |
| Components, composables, `main.ts`, a server route that fetches | `@localess/vue` |
| `vite.config.ts`, to register components from a folder | `@localess/vue/vite` |

## Rules

- **The `Localess` plugin runs in the browser: give it no `token` when content is fetched on the
  server**, and a Public token (published content only) only when the browser fetches. A Preview
  token stays in server-only files, with its own `localessClient()`. Management tokens
  (`mgt_…`) are for `@localess/cli` only.
- **Install the plugin in every app, server-rendered ones too:** it holds the component registry.
  Without it `LocalessComponent` renders "No component for schema …" for every block. With
  `@localess/nuxt`, the module installs it: write no plugin of your own.
- **Import from `@localess/vue`, never `@localess/client`:** it re-exports `localessClient`,
  `findLink`, `findReference`, `findAsset`, `LocalessApiError` and the content types.
- **Components are matched on `data._schema`.** The Vite plugin's `componentsDir` matches by type
  name: `hero-banner.vue` serves `HeroBanner`.
- **Type schema components with `defineProps<LocalessSchemaProps<T>>()`, and pass `links`,
  `references`, `assets` and `locale` to every nested `LocalessComponent`.** Fetch with
  `resolveLink: true` (and `resolveReference`, `resolveAsset` as needed), or `findLink` returns
  `/not-found`. Its paths have no locale prefix.
- **Render a page with `LocalessDocument`**, which applies live edits; use `LocalessComponent` for
  nested blocks.
- **A missing slug throws `LocalessApiError` with `status === 404`:** show your 404 page and rethrow
  every other error. A slug starts and ends without `/`.
- **Turn on `enableSync` on the deployment editors use, with a variable of your own**, not
  `NODE_ENV`. A Public token cannot read drafts: a page never published 404s unless it is fetched on
  the server with a Preview token and `version: 'draft'`.
- **Build asset URLs with `useLocalessAssets().assetLink(...)`**, never by hand: it needs no token.
- **Type content from one source:** `npx @localess/cli type generate` writes
  `.localess/localess.d.ts`; with schemas in code, use `InferContent` from `@localess/schema`.
- **Rich text:** `LocalessRichText`, not `v-html` of your own HTML. String renderers escape with
  `escapeHtml` and `escapeAttr`.

## Docs

Open only the file the task needs.

| File | Read it to |
|---|---|
| `docs/setup.md` | pick a token; install the `Localess` plugin and its options; register components; fetch content in a locale; handle a missing page |
| `docs/components.md` | render content with `LocalessComponent` or `LocalessDocument`; write a schema component; add editor attributes |
| `docs/ssr.md` | fetch on the server with a secret token in Vue SSR or a Nuxt app without `@localess/nuxt` |
| `docs/visual-editor.md` | turn on live editing; let the editor frame your site; drafts; `useLocalessSync` and `localessSyncOnDocument` |
| `docs/vite-plugin.md` | register components from a folder with `@localess/vue/vite`; which schema a file serves |
| `docs/content-helpers.md` | resolve links with `findLink`; read referenced documents with `findReference`; asset URLs and `findAsset`; render rich text and Markdown |
| `docs/api-reference.md` | look up every export of both entry points |
