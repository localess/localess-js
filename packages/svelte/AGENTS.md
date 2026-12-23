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
| Components, layouts, `+page.server.ts`, any Svelte or SvelteKit file | `@localess/svelte`, the one entry point |

## Rules

- **Call `defineLocaless()` at the top of the root `+layout.svelte`'s `<script>`**, never in `onMount`
  or a `+layout.ts`: it sets Svelte context, which works only while a component initializes.
- **The layout reaches the browser: `defineLocaless()` gets a Public token** (published content
  only). Fetch on the server in `+page.server.ts` with `localessClient()` and its own token; a
  Preview token stays there. Management tokens (`mgt_…`) are for `@localess/cli` only.
- **Import from `@localess/svelte`, never `@localess/client`:** it re-exports `localessClient`,
  `findLink`, `findReference`, `findAsset`, `LocalessApiError` and the content types.
- **Components are matched on `data._schema`.** `components` keys equal the schema ids in Localess.
  There is no Vite plugin: list them in `defineLocaless()`.
- **Type schema components with `LocalessSchemaProps<T>`, spread `{...localessEditable(data)}` on their
  root element, and pass `links`, `references`, `assets` and `locale` to every nested
  `LocalessComponent`.** Fetch with `resolveLink: true` (and `resolveReference`, `resolveAsset` as
  needed), or `findLink` returns `/not-found`. Its paths have no locale prefix.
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
- **Rich text:** `<LocalessRichText>`, not `{@html}` of your own HTML. `attributes` adds a class to its
  elements; `components` replaces one with your Svelte component.

## Docs

Open only the file the task needs.

| File | Read it to |
|---|---|
| `docs/setup.md` | pick a token; `defineLocaless()` and its options; register components; generated types |
| `docs/fetching.md` | fetch on the server in SvelteKit, or in the browser with `getLocaless()`; locales; a missing page |
| `docs/components.md` | render with `LocalessDocument` or `LocalessComponent`; write a schema component; editor attributes |
| `docs/visual-editor.md` | turn on live editing; drafts; let the editor frame your site; `localessSync`, `localessSyncOnDocument` |
| `docs/content-helpers.md` | links, references, asset URLs, rich text, Markdown |
| `docs/api-reference.md` | look up every export |
