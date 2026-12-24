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
| A Nuxt app | set it up with `@localess/nuxt`, from `nuxt.config.ts`; types and helpers still come from `@localess/vue` |
| `main.ts`, components, composables, the file that creates the client | `@localess/vue` |
| `vite.config.ts`, to register components from a folder and generate the `defineLocaless()` call | `@localess/vue/vite` |

## Rules

- **Two calls: `defineLocaless()` renders, `localessClient()` fetches.** `defineLocaless()` goes in
  `main.ts`, before the app mounts, and on the server too if the app renders there. It takes no token
  and returns nothing. It is not a Vue plugin: no `app.use()`. `@localess/nuxt` calls it for you, and
  with `@localess/vue/vite` `import 'virtual:localess'` does: do not call it too.
- **Create the client where you fetch, in a file of its own:** in a server-only file, where a Preview
  token (drafts) stays, or in a browser-only app in the browser, with a Public token. Management
  tokens (`mgt_…`) are for `@localess/cli` only.
- **Import from `@localess/vue`, never `@localess/client`:** it re-exports `localessClient`,
  `findLink`, `findReference`, `findAsset`, `LocalessApiError` and the content types.
- **Components are matched on `data._schema`.** The Vite plugin's `componentsDir` matches by type
  name: `hero-banner.vue` serves `HeroBanner`.
- **Type schema components with `defineProps<LocalessSchemaProps<T>>()`, and pass `links`,
  `references`, `assets` and `locale` to every nested `LocalessComponent`.** Fetch with
  `resolveLink: true` (and `resolveReference`, `resolveAsset` as needed), or `findLink` returns
  `/not-found`. With the locale in the URL,
  prefix content links only, and answer 404 for a locale not in your own list: Localess serves the
  default locale for one it does not know.
- **Render a page with `LocalessDocument`**, which applies live edits; use `LocalessComponent` for
  nested blocks.
- **A missing slug throws `LocalessApiError` with `status === 404`:** show your 404 page and rethrow
  every other error. A slug starts and ends without `/`.
- **Turn on `enableSync` on the deployment editors use, with a variable of your own**, not
  `NODE_ENV`. A Public token cannot read drafts: a page never published 404s unless it is fetched on
  the server with a Preview token and `version: 'draft'`.
- **Asset URLs:** `resolveAsset(data.image)`, for an `asset` field; it needs no token.
- **Type content from one source:** `npx @localess/cli type generate` writes
  `.localess/localess.d.ts`; with schemas in code, use `InferContent` from `@localess/schema`.
- **Rich text:** `LocalessRichText`, not `v-html` of your own HTML. String renderers escape with
  `escapeHtml` and `escapeAttr`.

## Docs

Start with your framework's file: complete SSR, SSG and SPA examples.

| File | Read it to |
|---|---|
| `docs/vite.md` | a Vite app: SSR, SSG, SPA |
| `docs/nuxt.md` | Nuxt, with or without `@localess/nuxt` |
| `docs/setup.md` | `defineLocaless()` and `localessClient()`; pick a token; register components; slugs, locales, missing pages |
| `docs/components.md` | render content with `LocalessComponent` or `LocalessDocument`; write a schema component; add editor attributes |
| `docs/visual-editor.md` | turn on live editing; the environment URL in Localess; let the editor frame your site; clicks there; drafts; `useLocalessSync` and `localessSyncOnDocument` |
| `docs/vite-plugin.md` | set up with `@localess/vue/vite` and `virtual:localess`; which schema a file serves |
| `docs/content-helpers.md` | resolve links with `findLink`; read referenced documents with `findReference`; asset URLs and `findAsset`; render rich text and Markdown |
| `docs/api-reference.md` | look up every export of both entry points |
