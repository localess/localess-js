# `@localess/model`: guide for coding agents

The types of the values the Localess headless CMS API returns (`Content`, `ContentLink`,
`AssetMetadata`, `Space`, `Translations`, …), the schema wire model, three pure helpers that read
them, `findLink`, `findReference` and `findAsset`, and `schemaTypeName`, a schema id's type name. No dependencies, no I/O; safe in browsers, Node and edge
runtimes. This guide and the `docs/` folder next to it ship with the package, so they describe the
installed version. Prefer them to what you remember: 5.0.0 changed `ContentData`. Paths in this file,
such as `docs/content.md`, are relative to the folder that holds it: the installed package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Import from here, or another package?

| You are writing | Import the types and helpers from |
|---|---|
| An app with a framework package (React, Vue, Nuxt, Svelte, Angular, Astro) | that package: it re-exports every type here and the three helpers |
| Code with `@localess/client` | `@localess/client`, which re-exports them too, or here |
| Code that needs the types without the SDK: a shared types package, fixtures, DTOs | `@localess/model` |

## Rules

- **Type content with your schema's type:** `Content<Page>`, `getContentBySlug<Page>(…)`, generated
  by `localess type generate` or inferred by `@localess/schema`. `ContentData` holds only `_id` and
  `_schema`: `content.data.title` on untyped content does not compile. Never cast to `any`.
- **A link, reference or asset field holds a `uri`, not its target.** Fetch with `resolveLink`,
  `resolveReference` or `resolveAsset`, then read the target with `findLink`, `findReference` or
  `findAsset`, never `content.links[uri]`: a lookup can miss (deleted, unpublished, not resolved).
- **An empty field is not an error:** `findLink` gives `'#'`, `findReference` and `findAsset` give
  `undefined`. The editor stores an empty link field as a link with `uri: null`, so to render nothing
  for it, check `link?.uri` rather than the href.
- **`Content.locale` is the locale served,** which is the space's default when the one asked for
  does not exist. Read it rather than assuming.
- **Render a `ContentRichText` with the rich text component of your framework package** (or
  `@localess/richtext`), never with HTML of your own built from the JSON.
- **The schema wire model mirrors the Localess API exactly:** do not add values to its unions.

## Docs

Open only the file the task needs.

| File | Read it to |
|---|---|
| `docs/content.md` | type a content response; the field values; the `links`, `references`, `assets` maps; `Space`, `Locale`, `Translations` |
| `docs/helpers.md` | turn a link, reference or asset field into an href, a document or metadata; a schema id into its type name |
| `docs/assets.md` | the metadata of an asset; the image transform parameters |
| `docs/schema-wire-model.md` | read or write schema definitions as the API and `localess schema pull`/`push` use them |
| `docs/api-reference.md` | look up every export |
