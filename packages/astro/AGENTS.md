# `@localess/astro`: guide for coding agents

Astro integration for the Localess headless CMS: one `localess()` entry in `astro.config.mjs` builds
the server-side client, registers your `.astro` components as the renderers of your content schemas,
and wires up the Localess Visual Editor. This guide and the `docs/` folder next to it ship with the
package, so they describe the installed version. Prefer them to what you remember: earlier majors
had different APIs. Paths in this file, such as `docs/setup.md`, are relative to the folder that
holds it: the installed package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Pick the entry point first

| You are writing | Import from |
|---|---|
| `astro.config.mjs`, frontmatter, `.ts` files: functions and types | `@localess/astro` |
| The components, as default imports | `@localess/astro/LocalessDocument.astro`, `/LocalessComponent.astro`, `/LocalessRichText.astro`, `/FallbackComponent.astro` |

`@localess/astro/middleware` and `@localess/astro/toolbarApp` are for the integration; never import them.

## Rules

- **Configure once, in `astro.config.mjs`:** `localess({ origin, spaceId, token, ... })`. Read
  `.env` there with Vite's `loadEnv`. Fetch with `getLocalessClient()`.
- **The token stays on the server** and is built into the server bundle: a Public or a Preview
  token, never a Management token (`mgt_…`, `@localess/cli` only), and never in the browser.
- **Import from `@localess/astro`, never `@localess/client` or `@localess/richtext`** (but its
  `/markdown-parser`, for a `markdown` field).
- **Set `componentsDir` to a folder of schema components only** (no default): every `.astro` file
  in it serves the schema its name gives by type name, so `hero-section.astro` serves `HeroSection`.
- **Type schema components with `LocalessSchemaProps<T>`, spread `localessEditable(data)` on their
  root element, and pass `links`, `references`, `assets` and `locale` to every nested
  `LocalessComponent`.** Fetch with `resolveLink: true` (and `resolveReference`, `resolveAsset` as
  needed), or `findLink` returns `/not-found`. Its paths have no locale prefix.
- **A missing slug throws `LocalessApiError` with `status === 404`:** set `Astro.response.status`
  and `return Astro.rewrite('/404')`; rethrow every other error.
- **Visual Editor:** `livePreview` (needs `output: 'server'`) shows edits as they are typed, with
  `getLivePayload(Astro, content.id)` and `applyLiveEdit(content, preview)`, never the new `data`
  alone; `enableSync` reloads after a save. Only on the deployment editors use, with a variable of
  your own.
- **Asset URLs:** `resolveAsset(field, params)`, not the `resolveAsset: true` fetch option.
- **Rich text:** `<LocalessRichText>`, not `set:html` of your own HTML. `attributes` adds a class to its
  elements; `components` replaces one with your Astro component.
- **Type content from one source:** `npx @localess/cli type generate` writes
  `.localess/localess.d.ts`; with schemas in code, use `InferContent` from `@localess/schema`.

## Docs

Open only the file the task needs.

| File | Read it to |
|---|---|
| `docs/setup.md` | pick a token; `localess()` and its options; `getLocalessClient()`; generated types |
| `docs/fetching.md` | fetch a page under server or static output; locales; translations; a missing page |
| `docs/components.md` | render with `LocalessDocument` or `LocalessComponent`; the component registry; write a schema component; fallback |
| `docs/visual-editor.md` | turn on `livePreview` or `enableSync`; drafts; let the editor frame your site |
| `docs/content-helpers.md` | links, references, asset URLs, rich text, Markdown |
| `docs/api-reference.md` | look up every export |
