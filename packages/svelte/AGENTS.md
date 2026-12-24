# `@localess/svelte`: guide for coding agents

Svelte 5 integration for the Localess headless CMS: it renders Localess content with your Svelte
components, edits it live in the Localess Visual Editor, and renders rich text. It does not fetch for
you. This guide and the `docs/` folder next to it ship with the package, so they describe the
installed version. Prefer them to what you remember: earlier majors had different APIs. Paths in this
file, such as `docs/setup.md`, are relative to the folder that holds it: the installed package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Pick the entry point first

| You are writing | Import from |
|---|---|
| Components, layouts, `+page.server.ts`, any Svelte or SvelteKit file | `@localess/svelte` |
| `vite.config.ts`, to register components from a folder | `@localess/svelte/vite` |

## Rules

- **Two calls: `defineLocaless()` renders, `localessClient()` fetches.** `defineLocaless()` goes at the
  top of the root `+layout.svelte`'s `<script>`, never in `onMount`. It takes no token and returns nothing.
- **Create the client in `src/lib/server/`** and fetch in `+page.server.ts`: a Preview token (drafts)
  stays on the server. Only a browser-only app creates it in the browser, with a Public token.
  Management tokens (`mgt_…`) are for `@localess/cli` only.
- **Import from `@localess/svelte`, never `@localess/client`:** it re-exports `localessClient`,
  `findLink`, `findReference`, `findAsset`, `LocalessApiError` and the content types.
- **Components are matched on `data._schema`.** `components` keys equal the schema ids in Localess.
  With the Vite plugin's `componentsDir`, `hero-banner.svelte` serves `HeroBanner`, and
  `import 'virtual:localess'` in the layout replaces the `defineLocaless()` call: never use both.
- **Type schema components with `LocalessSchemaProps<T>`, spread `{...localessEditable(data)}` on their
  root element, and pass `links`, `references`, `assets` and `locale` to every nested
  `LocalessComponent`.** Fetch with `resolveLink: true` (and `resolveReference`, `resolveAsset` as
  needed), or `findLink` returns `/not-found`. With the locale in the URL,
  prefix content links only, and answer 404 for a locale not in your own list: Localess serves the
  default locale for one it does not know.
- **Render a page with `LocalessDocument`**, which applies live edits; use `LocalessComponent` for
  nested blocks.
- **A missing slug throws `LocalessApiError` with `status === 404`:** call SvelteKit's `error(404)`
  and rethrow every other error. A slug starts and ends without `/`.
- **Turn on `enableSync` on the deployment editors use, with a variable of your own**, not `dev`: a
  deployed preview is a production build too.
- **Spread both editor helpers; they are not actions:** `{...localessEditable(data)}` and
  `{...localessEditableField<T>('title')}` render on the server too. `use:localessEditable` was removed in 5.0.0.
- **Type content from one source:** `npx @localess/cli type generate` writes
  `.localess/localess.d.ts`; with schemas in code, use `InferContent` from `@localess/schema`.
- **Asset URLs:** `resolveAsset(data.image)`, for an `asset` field; it needs no token.
- **Rich text:** `<LocalessRichText>`, not `{@html}` of your own HTML. `attributes` adds a class to its
  elements; `components` replaces one with your Svelte component.

## Docs

Start with your framework's file, then open only what the task needs.

| File | Read it to |
|---|---|
| `docs/sveltekit.md` | build a page in SvelteKit: complete SSR, SSG and SPA examples |
| `docs/vite.md` | build a page in Svelte without SvelteKit (SPA) |
| `docs/setup.md` | `defineLocaless()` and `localessClient()`; pick a token; environment variables; register components; generated types |
| `docs/vite-plugin.md` | register components from a folder; when to call `defineLocaless()` instead |
| `docs/fetching.md` | slugs, locales, a missing page, fetch parameters |
| `docs/components.md` | render with `LocalessDocument` or `LocalessComponent`; write a schema component; editor attributes |
| `docs/visual-editor.md` | turn on live editing; drafts; the environment URL in Localess; let the editor frame your site; clicks there; `localessSync`, `localessSyncOnDocument` |
| `docs/content-helpers.md` | links, references, asset URLs, rich text, Markdown |
| `docs/api-reference.md` | look up every export |
