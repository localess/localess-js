# Localess + Nuxt (static)

[Nuxt](https://nuxt.com/) prerendering [Localess](https://github.com/localess/localess) content to static HTML with `nuxt generate`, through
the `@localess/nuxt` module, which wraps `@localess/vue`. TailwindCSS for styling.

The same app as [`playgrounds/nuxt-ssr`](../nuxt-ssr/README.md), built for a static host instead of a Node server.

## What this demonstrates

- Config-driven setup: the `localess` options in `nuxt.config.ts` set up rendering and the server's client, so there is no plugin file of
  your own
- Fetching at build time with `useLocalessServerClient()` (from `#localess/server`) in `server/api/content.ts`, using `token`.
  `nuxt generate` runs that route while it prerenders, and stores each answer in the page's `_payload.json`; no server is deployed, so the
  token is read only during the build and never reaches the output
- **Live editing in the Visual Editor** on the static build: `enableSync: true` in `nuxt.config.ts`, and `LocalessDocument` applies the
  editor's edits in the browser, with no token there. Sync does nothing outside an iframe, so one build serves visitors and the editor here;
  for a real site, build twice instead: the public site with sync off, and a preview build for the editor with it on
  (`docs/visual-editor.md` of `@localess/nuxt`)
- Every page listed for the prerenderer: the `prerender:routes` hook in `nuxt.config.ts` asks `getLinks({ kind: 'document' })` for the
  published documents, and adds each one under each locale, and `/`. A catch-all page has no fixed set of paths, and Nuxt's crawler only
  finds pages something links to
- Components registered from `app/components/localess/` by `componentsDir`, with no registry to keep: `Page.vue` and `Button.vue` render the
  `Page` and `Button` schemas, and `TeaserCard.vue` the schema `teaser-card`, matched by its type name
- The Nuxt cases of a component folder, on the mock's `components` page. `ClientNote.client.vue` renders in the browser only.
  `Chart.server.vue` is skipped with a build warning, because a server component renders through Nuxt islands only, so the `Chart` block
  shows the "No component for schema" message, like `NewBlock`, which has no file at all. `RichText.vue` serves the `RichText` schema and
  leaves the SDK's `<LocalessRichText>` alone, although Nuxt's own naming would give the file that name
- The mock's field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`): `Fields.vue`,
  `Card.vue`, `Level.vue` and `Target.vue` each serve several schemas through `components` entries next to `componentsDir` (`fieldsplain`
  and `fieldsi18n`, `nestedpage` and `level1` to `level5`, …), and `Edgecases.vue` serves `edgecases` by its name. They resolve links,
  references and assets with `findLink`, `findReference`, `findAsset` and `resolveAsset()`, and pass `locale` down to nested blocks
- Published content, or drafts in a build of its own for editors (`LOCALESS_PREVIEW=true`): a static page is written once, for every
  visitor. [`playgrounds/nuxt-ssr`](../nuxt-ssr/README.md) shows drafts by restarting the same build
- A catch-all page (`app/pages/[...slug].vue`) resolving any CMS slug, returning Nuxt's built-in error page (`createError`) when the content
  doesn't exist
- An active-locale nav link indicator and light/dark theme toggle (`app/components/theme-toggle.vue`) in the root layout — UX patterns built
  on the SDK, not part of its API
- **Translations** for interface text: `app/app.vue` fetches the Nitro route `server/api/translations.ts`
  (`useLocalessServerClient().getTranslations()`) for the URL's locale with `useAsyncData`, prerendered into each page's payload, and the
  nav names each locale from the `locale.<id>` keys (`localeName()` in `shared/utils/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with `routeRules` in `nuxt.config.ts`,
  prerendered as a meta refresh, a path outside every locale is a 404, and content links keep the page's locale (`localeHref()` in
  `shared/utils/route.ts` prefixes what `findLink` returns), and `<NuxtLink>` renders them, so following one navigates client-side

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run build     # nuxt generate: writes the site to .output/public
npm run preview   # serves .output/public
```

`npm run dev` runs the same app with server rendering, for working on it.

## Point it at your own Localess space

Edit the `localess` options in `nuxt.config.ts` — replace `origin`, `spaceId`, and `token` (pre-filled with the mock Localess API's values)
with your own. Set `token` with the `LOCALESS_API_TOKEN` environment variable of the build rather than in the file. Content you publish
later shows up after the next build.

With `LOCALESS_PREVIEW=true` the build prerenders drafts: for a static site only editors can open, since the drafts are in its HTML.

Then set `SPACE_DEFAULT_LOCALE` in `shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                          | Shows                                                                                                                                                                                                                                                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nuxt.config.ts`              | The `localess` module options (origin, space, `token`, `componentsDir`, `enableSync`), and the `prerender:routes` hook listing every document, with link crawling off                                                                                                                                                  |
| `server/api/content.ts`       | `useLocalessServerClient()` fetch, locale/slug resolution, 404 handling                                                                                                                                                                                                                                                |
| `app/components/localess/`    | The schema components, registered by `componentsDir`; `localessEditable`, `LocalessComponent`, `LocalessRichText`                                                                                                                                                                                                      |
| `app/pages/[...slug].vue`     | `<LocalessDocument>` rendering the fetched document                                                                                                                                                                                                                                                                    |
| `app/app.vue`                 | Active-locale nav + theme toggle                                                                                                                                                                                                                                                                                       |
| `shared/utils/locales.ts`     | The locales the hook prerenders                                                                                                                                                                                                                                                                                        |
| `shared/utils/route.ts`       | `resolveLocaleAndSlug`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                                                                |
| `shared/models/localess.d.ts` | Types generated by the Localess CLI                                                                                                                                                                                                                                                                                    |
| `app/components/rich-text/`   | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `app/utils/rich-text-elements.ts` replaces every element, `rich-text-variants.ts` adds attributes to each |

## Learn more

- [Localess Nuxt docs: SSG](https://github.com/localess/localess-js/blob/main/packages/nuxt/docs/nuxt.md#ssg-prerendered-pages)
- [Localess Vue docs](https://github.com/localess/localess-js/tree/main/packages/vue/docs)
- [Nuxt prerendering](https://nuxt.com/docs/getting-started/prerendering)
