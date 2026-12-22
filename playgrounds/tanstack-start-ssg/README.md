# Localess + TanStack Start (Static Prerendering)

The static-prerendering counterpart to the `tanstack-start-ssr` playground: `prerender.pages` in `vite.config.ts` builds the whole site to static HTML instead of serving it per-request.

## What this demonstrates

- The "two client instances" pattern documented in [the React docs](https://github.com/localess/localess-js/blob/main/packages/react/docs/prerendering.md#prerendering-pages-two-clients-are-expected): path enumeration for `prerender.pages` runs as plain Node before any Vite module graph exists, so it builds a **second, standalone client** via `localessClient` from `@localess/react/ssr`, separate from the `localess()`-managed client used for actual page rendering — this is expected, not a bug to dedupe
- **Live editing in the Visual Editor** on the static build: `enableSync: true` in `localess()`, `virtual:localess-init` imported in `src/routes/__root.tsx` so the browser gets the registry too (the server functions' import reaches the build only), and `$.tsx` renders the default export's `LocalessDocument`, which applies the editor's edits in the browser. Sync does nothing outside an iframe, so one build serves visitors and the editor here; for a real site, build twice instead: the public site with sync off, and a preview build for the editor with it on
- **Static server functions**: `getPageContent` and `getTranslations` (`src/shared/server/`) end with `staticFunctionMiddleware` from `@tanstack/start-static-server-functions`, so the build saves each call's result as JSON under `__tsr/staticServerFnCache/`. Following a link navigates client-side and its loader fetches that file, since a static host has no server to answer the server function, and the browser never calls Localess
- Same active-locale detection (`src/routes/__root.tsx`, `src/shared/utils/route.ts`) and theme toggle as the SSR variant, now baked into static HTML
- **Translations** for interface text: the root route's `loader` calls the `getTranslations` server function (`src/shared/server/get-translations.ts`) for the URL's locale at build time, and the nav names each locale from the `locale.<id>` keys (`localeName()` in `src/shared/utils/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with the meta refresh of `src/routes/index.tsx` (its `head`), since a static site has no server to redirect, a path outside every locale is a 404, and content links keep the page's locale (`localeHref()` in `src/shared/utils/route.ts` prefixes what `findLink` returns), and `ContentLink` renders them through TanStack Router's `Link` to the catch-all route, so following one navigates client-side; the header's locale links go through TanStack Router's `Link` as well, and the root route's `shouldReload: true` loads the new locale's translations, since its match stays the same across pages

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at it (`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run `npm run build` to produce the static site.

A block whose schema has no component renders nothing here: `fallbackComponent: false` in `vite.config.ts`.

## Point it at your own Localess space

Update the Localess config in `vite.config.ts` (`localess({...})`, used for the build) and wherever `prerender.pages` builds its standalone `localessClient` for path enumeration. Replace `origin`, `spaceId`, and `token` (pre-filled with the mock Localess API's values) in both places with your own.

Then set `SPACE_DEFAULT_LOCALE` in `src/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                     | Shows                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vite.config.ts`                         | `localess()` plugin setup with `enableSync: true` + `prerender.pages` path enumeration, with link crawling off                                                                                                                                                                                                                                                |
| `src/components/localess/`               | Schema components registered by `componentsDir`; `teaser-card.tsx` serves the schema `teaser-card`; `fields.tsx`, `card.tsx`, `level.tsx` and `target.tsx` serve several schemas each through `components` entries in `vite.config.ts`, for the mock's field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`) |
| `src/routes/__root.tsx`                  | `virtual:localess-init` for the browser, active-locale detection, nav links, theme toggle                                                                                                                                                                                                                                                                     |
| `src/routes/index.tsx`                   | `/`: a meta refresh to `SPACE_DEFAULT_LOCALE` in its `head`, since the prerender follows a redirect and copies the page                                                                                                                                                                                                                                       |
| `src/routes/$.tsx`                       | Static catch-all route with the client-side `LocalessDocument`; a 404 for a path outside every locale                                                                                                                                                                                                                                                         |
| `src/shared/server/`                     | `getPageContent` and `getTranslations`, server functions made static by `staticFunctionMiddleware`                                                                                                                                                                                                                                                            |
| `src/shared/utils/route.ts`              | `resolveLocaleAndSlug`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                                                                                                       |
| `src/shared/components/content-link.tsx` | `ContentLink`: a content link through TanStack Router's `Link` to the catch-all route `/$`, or a plain `<a>` for a URL outside the site                                                                                                                                                                                                                       |
| `src/shared/components/rich-text/`       | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each                                                                |

## Learn more

- [Localess React docs — Static Prerendering: Two Client Instances Are Expected](https://github.com/localess/localess-js/blob/main/packages/react/docs/prerendering.md#prerendering-pages-two-clients-are-expected)
