# Localess + Nuxt (SSR)

[Nuxt](https://nuxt.com/) rendering [Localess](https://github.com/localess/localess) content through the `@localess/nuxt` module, which
wraps `@localess/vue`. TailwindCSS for styling.

## What this demonstrates

- Config-driven setup: the `localess` options in `nuxt.config.ts` set up rendering and the server's client, so there is no plugin file of
  your own
- Server-side fetching with `useLocalessServerClient()` (from `#localess/server`) in `server/api/content.ts`, using `token`, a Preview
  token. It stays in the server's runtime config, so no token is in what a visitor downloads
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
- `<LocalessDocument>` picking up the Visual Editor's live `input`/`change` events automatically, since `enableSync` is on
- A catch-all page (`app/pages/[...slug].vue`) resolving any CMS slug, returning Nuxt's built-in error page (`createError`) when the content
  doesn't exist
- An active-locale nav link indicator and light/dark theme toggle (`app/components/theme-toggle.vue`) in the root layout — UX patterns built
  on the SDK, not part of its API. The toggle defers reading `localStorage`/`prefers-color-scheme` to `onMounted`, since `window` isn't
  available during SSR
- **Translations** for interface text: `app/app.vue` fetches the Nitro route `server/api/translations.ts`
  (`useLocalessServerClient().getTranslations()`) for the URL's locale with `useAsyncData`, and the nav names each locale from the
  `locale.<id>` keys (`localeName()` in `shared/utils/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with `routeRules` in `nuxt.config.ts`, a
  path outside every locale is a 404, and content links keep the page's locale (`localeHref()` in `shared/utils/route.ts` prefixes what
  `findLink` returns), and `<NuxtLink>` renders them, so following one navigates client-side

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)). In CI, `npm run test:playgrounds` builds it, starts its server
and checks every page it answers.

```bash
npm install
npm run dev
```

Open the local URL printed in the terminal (Vite's default is `http://localhost:3000`).

## Preview deployment

Editors need to see drafts, visitors must not. So a real site is deployed twice: the public site, and a preview deployment that editors open
in the Visual Editor. Nuxt replaces the module's options with variables when the server starts, so one build can serve as either:

```bash
npm run build
NUXT_LOCALESS_VERSION=draft NUXT_LOCALESS_CACHE_TTL=false node .output/server/index.mjs
```

The server's client then reads drafts and keeps no cache, so a reload shows what was just saved. With the mock, Home's title ends in
"(draft)", and `/en/blog/upcoming`, which was never published, is a page instead of a 404. Drafts need a Preview token. This playground uses
one for both; a real public site can use a Public token, and would turn `enableSync` on in the preview deployment only, with
`NUXT_PUBLIC_LOCALESS_ENABLE_SYNC=true`.

## Point it at your own Localess space

Edit the `localess` options in `nuxt.config.ts` — replace `origin`, `spaceId`, and `token` (pre-filled with the mock Localess API's values)
with your own. `token` stays on the server; set it with the `LOCALESS_API_TOKEN` environment variable rather than in the file.

Then set `SPACE_DEFAULT_LOCALE` in `shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                          | Shows                                                                                                                                                                                                                                                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nuxt.config.ts`              | The `localess` module options: origin, space, `token`, `componentsDir`, `fallbackComponent`, `enableSync`                                                                                                                                                                                                              |
| `server/api/content.ts`       | `useLocalessServerClient()` fetch, locale/slug resolution, 404 handling                                                                                                                                                                                                                                                |
| `app/components/localess/`    | The schema components, registered by `componentsDir`; `localessEditable`, `LocalessComponent`, `LocalessRichText`                                                                                                                                                                                                      |
| `app/pages/[...slug].vue`     | `<LocalessDocument>` for live-synced rendering                                                                                                                                                                                                                                                                         |
| `app/app.vue`                 | Active-locale nav + theme toggle                                                                                                                                                                                                                                                                                       |
| `shared/utils/route.ts`       | `resolveLocaleAndSlug`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                                                                |
| `shared/models/localess.d.ts` | Types generated by the Localess CLI                                                                                                                                                                                                                                                                                    |
| `app/components/rich-text/`   | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `app/utils/rich-text-elements.ts` replaces every element, `rich-text-variants.ts` adds attributes to each |

## Learn more

- [Localess Nuxt docs: SSR](https://github.com/localess/localess-js/blob/main/packages/nuxt/docs/nuxt.md#ssr-pages-rendered-on-a-server)
- [Localess Vue docs](https://github.com/localess/localess-js/tree/main/packages/vue/docs)
- [Nuxt docs](https://nuxt.com/docs)
