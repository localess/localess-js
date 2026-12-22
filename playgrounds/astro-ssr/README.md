# Localess + Astro (SSR)

An Astro app in `server` output mode, rendering [Localess](https://github.com/localess/localess) content via the `@localess/astro`
integration. See [`@localess/astro`'s docs](https://github.com/localess/localess-js/blob/main/packages/astro/docs) for the full API this
playground exercises.

## What this demonstrates

- The `localess({...})` integration registered in `astro.config.mjs`, with components registered from `componentsDir`, and `Fallback.astro`
  from the same folder as `fallbackComponentPath`, for a block whose schema has no component
- A `[...path]` catch-all route resolving any CMS slug per-request
- Live Visual Editor preview (`livePreview: true`) via the integration's live-preview middleware, with the catch-all route calling
  `getLivePayload(Astro, document.id)` and `applyLiveEdit` to render the unsaved edit of the document being edited (the integration's
  dev-toolbar "Localess" app is a links panel, unrelated to preview)
- Rich text rendering and `resolveAsset()` (`richtext-test.astro`)
- Locale-aware routing and a light/dark theme toggle wired up in `src/layouts/Layout.astro` — UX patterns on top of the integration, not
  part of its API
- **Translations** for interface text: `src/layouts/Layout.astro` fetches `getLocalessClient().getTranslations()` for the page's locale, and
  the nav names each locale from the `locale.<id>` keys (`localeName()` in `src/shared/utils/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with `redirects` in `astro.config.mjs`, a
  path outside every locale is a 404, and content links keep the page's locale (`localeHref()` in `src/shared/utils/route.ts` prefixes what
  `findLink` returns)

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)). In CI, `npm run test:playgrounds` builds it, starts its server
and checks every page it answers.

```bash
npm install
npm run dev
```

Open the local URL printed in the terminal (Astro's default is `http://localhost:4321`). Run `npm run build && npm start` to try the built
Node server.

## Point it at your own Localess space

Edit the `localess({...})` options in `astro.config.mjs` — replace `origin`, `spaceId`, and `token` (pre-filled with the mock Localess API's
values) with your own.

Then set `SPACE_DEFAULT_LOCALE` in `src/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                              | Shows                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `astro.config.mjs`                | `localess()` integration setup                                                                                                                                                                                                                                                                                                                                           |
| `src/pages/[...path]/index.astro` | `getLivePayload`, `applyLiveEdit`, `getLocalessClient().getContentBySlug`, `LocalessApiError` 404 handling, `LocalessDocument`                                                                                                                                                                                                                                           |
| `src/shared/utils/route.ts`       | `resolveLocaleAndSlug`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                                                                                                                  |
| `src/layouts/Layout.astro`        | Theme toggle, locale nav links                                                                                                                                                                                                                                                                                                                                           |
| `src/pages/richtext-test.astro`   | `LocalessRichText` and `resolveAsset()`                                                                                                                                                                                                                                                                                                                                  |
| `src/components/localess/`        | Schema components registered by `componentsDir`; `TeaserCard.astro` serves the schema `teaser-card`; `Fields.astro`, `Card.astro`, `Level.astro` and `Target.astro` serve several schemas each through `components` entries in `astro.config.mjs`, for the mock's field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`) |
| `src/components/rich-text/`       | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; the dialog is `LeaveSiteDialog.astro`, once in the layout; `every-element` replaces every element, and `variants.ts` adds attributes to each                |

Generate CMS-driven TypeScript types for your own schemas with:

```bash
npm run localess:login
npm run localess:types
```

## Learn more

- [Localess Astro docs](https://github.com/localess/localess-js/blob/main/packages/astro/docs)
- [Astro docs](https://docs.astro.build/)
