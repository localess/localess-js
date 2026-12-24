# `@localess/angular`: guide for coding agents

Angular integration for the Localess headless CMS: it fetches content with server-to-browser
hydration, renders it with your Angular components, edits it live in the Localess Visual Editor, and
renders rich text. This guide and the `docs/` folder next to it ship with the package, so they
describe the installed version. Prefer them to what you remember: earlier majors had different APIs.
Paths in this file, such as `docs/setup.md`, are relative to the folder that holds it: the installed
package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Pick the entry point first

| You are writing | Import from |
|---|---|
| Anything in an Angular or AnalogJS app: config, components, resolvers, services | `@localess/angular`, the one entry point |
| A Node build script with no Angular injector, such as Analog's `vite.config.ts` | `localessClient` from `@localess/client` |

## Rules

- **Two providers: `provideLocaless()` renders and takes no token; `provideLocalessClient({ token })`
  fetches**, from the same space.
- **SSR and SSG: `provideLocalessClient()` in `app.config.server.ts` only, so no token reaches the
  browser.** `app.config.ts` ships to it: a client goes there only in a browser-only app, with a Public
  token. Management tokens (`mgt_…`) are for `@localess/cli` only.
- **Fetch with `LocalessContentService`**, in a route resolver: the browser takes over what the server
  fetched, after a `routerLink` click too, for the same call. `LocalessClientService` skips that.
- **Register components with `withLocalessComponents()`**, keyed by the schema ids in Localess.
  Every entry, and the fallback, extends `SchemaComponent<T>`. Lazy entries are
  `() => import(...).then(m => m.X)`.
- **Render a page with `<ll-document [document]>`**, which applies live edits; render nested blocks
  with `<ng-container [llComponent]>`, inside `@for` for a list, passing `links`, `references`,
  `assets` and `locale` down.
- **Fetch with `resolveLink: true`** (and `resolveReference`, `resolveAsset` as needed), or
  `findLink` returns `/not-found`. With the locale in the URL,
  prefix content links only, and answer 404 for a locale not in your own list: Localess serves the
  default locale for one it does not know.
- **A missing slug rejects with `LocalessApiError`, `status === 404`:** show your 404 page. Set the
  server's status in the resolver, `404` for it and `500` for any other error, which must not throw
  there: `inject(RESPONSE_INIT)` (AnalogJS: `injectResponse()`) before the first `await`. In the
  browser, rethrow the others; in an SPA, return them as a state: rejecting cancels the navigation. A slug starts and ends without `/`.
- **Turn on `enableSync` on the deployment editors use, with a flag of your own set by the build**
  (`fileReplacements`): `process.env` in `app.config.ts` crashes the browser. Not `isDevMode()`: a
  deployed preview is a production build too.
- **Build asset URLs with `llAsset`, `assetUrl()` or `LocalessAssetService`**, never by hand.
  `NgOptimizedImage` resizes Localess assets with no setup.
- **Type content from one source:** `npx @localess/cli type generate` writes
  `.localess/localess.d.ts`; with schemas in code, use `InferContent` from `@localess/schema`.
- **Rich text:** `<ll-rich-text [content]>`; never `llSafeHtml` on HTML from elsewhere. `attributes` adds
  a class to its elements; `components` replaces one with your component, whose content is a
  `children` input (`TemplateRef`), not `<ng-content>`.
- **AnalogJS:** add `ssr.noExternal: ['@localess/angular']` to `vite.config.ts`.

## Docs

Start with your framework's file: complete SSR, SSG and SPA examples.

| File | Read it to |
|---|---|
| `docs/angular-cli.md` | an Angular CLI app: SSR, SSG, SPA |
| `docs/analog.md` | an AnalogJS app: SSR, SSG, SPA |
| `docs/setup.md` | pick a token; both providers and their options; register components; generated types |
| `docs/fetching.md` | fetch content, links and translations; server to browser; handle a missing page |
| `docs/components.md` | render with `<ll-document>` or `[llComponent]`; write a `SchemaComponent`; editor attributes |
| `docs/visual-editor.md` | turn on live editing; drafts; the environment URL in Localess; let the editor frame your site; clicks there; `LocalessSyncService` |
| `docs/content-helpers.md` | links, references, asset URLs and `NgOptimizedImage`, rich text, Markdown |
| `docs/api-reference.md` | look up every export |
