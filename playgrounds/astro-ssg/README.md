# Localess + Astro (Static Output)

The static-output counterpart to the `astro-ssr` playground: `output: 'static'`-equivalent build (build-time content fetch, static
prerender) instead of the `server` adapter, using the same `@localess/astro` integration.

## What this demonstrates

- The same two calls as `astro-ssr`, the `localess({...})` integration and `localessClient()` in `src/lib/localess.ts`, but with Astro's
  default **static output** (no `output: 'server'`) — content is fetched and pages are rendered at build time
- **The Visual Editor on a static build**: `enableSync: true` in `astro.config.mjs` loads the sync script in the editor's iframe, so editors
  can select blocks, and reloads the page on a save, publish or unpublish. It shows no edit as it is typed: the pages render at build time
  only, so the reload shows the prerendered content until the next build. Showing each edit needs `livePreview`, which re-renders on the
  server and so needs `output: 'server'`, as in the `astro-ssr` playground
- The same `[...path]` catch-all route as the SSR variant, but pre-rendered: `getStaticPaths()` builds every locale/slug pair from
  `client.getLinks({ kind: 'document' })`, and the same rich text and locale/theme-toggle UX is baked into static HTML at build
- **Translations** for interface text: `src/layouts/Layout.astro` fetches `client.getTranslations()` for the page's locale at build time,
  and the nav names each locale from the `locale.<id>` keys (`localeName()` in `src/shared/utils/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with `redirects` in `astro.config.mjs`,
  prerendered as a meta refresh, a path outside every locale is a 404, and content links keep the page's locale (`localeHref()` in
  `src/shared/utils/route.ts` prefixes what `findLink` returns)

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground points at it
(`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`, read at build time only), so it runs with
no real space, token or network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Open the local URL printed in the terminal (Astro's default is `http://localhost:4321`). Run `npm run build` to produce the static site.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `src/shared/utils/space.ts` with your own, and set your token in the `LOCALESS_API_TOKEN` variable when
you build: without it, `astro.config.mjs` falls back to the mock Localess API's. `src/lib/localess.ts` reads it from `astro:env/server`, so
the build fails if a `<script>` or a hydrated component imports that file, and the token is in no file of the site.

With `LOCALESS_PREVIEW=true` the build prerenders drafts: for a static site only editors can open, since the drafts are in its HTML.

Then set `SPACE_DEFAULT_LOCALE` in `src/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                              | Shows                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `astro.config.mjs`                | `localess()` integration setup, with `enableSync`                                                                                                                                                                                                                                                                                                                        |
| `src/lib/localess.ts`             | `localessClient()`, which fetches while the site is built                                                                                                                                                                                                                                                                                                                |
| `src/shared/utils/space.ts`       | `origin` and `spaceId`, which `localess()` and `localessClient()` share                                                                                                                                                                                                                                                                                                  |
| `src/pages/[...path]/index.astro` | `getStaticPaths()` from `getLinks()`, `getContentBySlug`, `LocalessDocument`                                                                                                                                                                                                                                                                                             |
| `src/shared/utils/locales.ts`     | `LOCALES` list fed to `getStaticPaths()`                                                                                                                                                                                                                                                                                                                                 |
| `src/shared/utils/route.ts`       | `localeHref()`, which gives content links the page's locale (`getStaticPaths()` builds the locale from `LOCALES` itself)                                                                                                                                                                                                                                                 |
| `src/layouts/Layout.astro`        | Theme toggle, locale nav links                                                                                                                                                                                                                                                                                                                                           |
| `src/components/localess/`        | Schema components registered by `componentsDir`; `TeaserCard.astro` serves the schema `teaser-card`; `Fields.astro`, `Card.astro`, `Level.astro` and `Target.astro` serve several schemas each through `components` entries in `astro.config.mjs`, for the mock's field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`) |
| `src/components/rich-text/`       | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; the dialog is `LeaveSiteDialog.astro`, once in the layout; `every-element` replaces every element, and `variants.ts` adds attributes to each                |

Generate CMS-driven TypeScript types for your own schemas with:

```bash
npm run localess:login
npm run localess:types
```

## Learn more

- [Localess Astro docs: SSG](https://github.com/localess/localess-js/blob/main/packages/astro/docs/astro.md#ssg-prerendered-pages)
- [Astro docs](https://docs.astro.build/)
