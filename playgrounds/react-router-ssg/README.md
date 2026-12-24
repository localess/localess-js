# Localess + React Router v7 (Static Prerendering)

The static-prerendering counterpart to the `react-router-ssr` playground: `ssr: false` with an explicit `prerender()` path list in
`react-router.config.ts`, so the whole site is built to static HTML.

## What this demonstrates

- One client for the whole build, in `app/shared/server/localess.server.ts`: `react-router.config.ts`'s `prerender()` imports it to list
  every locale × slug path, and the loaders to fetch the pages. The `.server` in its name keeps it, and its token, out of the browser bundle
- The same `localess()` setup as `react-router-ssr` for the actual page rendering at build time
- **Live editing in the Visual Editor** on the static build: `enableSync: true` in `localess()`, and `catch-all.tsx` renders the default
  export's `LocalessDocument`, which applies the editor's edits in the browser. `virtual:localess`, imported in `app/root.tsx`, sets up the
  browser's registry as well as the build's. Sync does nothing outside an iframe, so one build serves visitors and the editor here; for a
  real site, build twice instead: the public site with sync off, and a preview build for the editor with it on
- Same active-locale nav link + theme toggle UX as the SSR variant, now baked into static HTML
- **Translations** for interface text: a `loader` on the root route (`app/root.tsx`) fetches `getTranslations()` for the URL's locale, read
  from the route's `params["*"]` (the URL of a data request ends in `.data`, so `/fr` loads `/fr.data`) at build time, and `Layout` reads it
  with `useRouteLoaderData('root')` to name each locale in the nav from the `locale.<id>` keys (`localeName()` in
  `app/shared/utils/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with the meta refresh of
  `app/routes/index.tsx`, since a static site has no server to redirect, a path outside every locale is a 404, and content links keep the
  page's locale (`localeHref()` in `app/shared/utils/route.ts` prefixes what `findLink` returns), and `ContentLink` renders them through
  React Router's `Link`, so following one navigates client-side; the header's locale links go through React Router's `Link` as well, and
  `shouldRevalidate` in `app/root.tsx` loads the new locale's translations, which React Router keeps on a client-side navigation with
  `ssr: false`

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Open the local URL printed in the terminal. Run `npm run build` to produce the static site.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `vite.config.ts` and in `app/shared/server/localess.server.ts`, and `token` in the latter, with your own:
they are pre-filled with the mock Localess API's values.

With `LOCALESS_PREVIEW=true` the build prerenders drafts: for a static site only editors can open, since the drafts are in its HTML.

Then set `SPACE_DEFAULT_LOCALE` in `app/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                     | Shows                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/shared/server/localess.server.ts`   | The client that fetches at build time, with the token                                                                                                                                                                                                                                                                                                         |
| `react-router.config.ts`                 | `prerender()`: the paths, listed with that client                                                                                                                                                                                                                                                                                                             |
| `vite.config.ts`                         | `localess()` plugin setup for the build and the browser, with `enableSync: true`                                                                                                                                                                                                                                                                              |
| `app/components/localess/`               | Schema components registered by `componentsDir`; `teaser-card.tsx` serves the schema `teaser-card`; `fields.tsx`, `card.tsx`, `level.tsx` and `target.tsx` serve several schemas each through `components` entries in `vite.config.ts`, for the mock's field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`) |
| `app/routes/index.tsx`                   | `/`: a meta refresh to `SPACE_DEFAULT_LOCALE`, since SPA mode refuses a redirect on `/`                                                                                                                                                                                                                                                                       |
| `app/routes/catch-all.tsx`               | Static route rendering with the client-side `LocalessDocument`; a 404 for a path outside every locale                                                                                                                                                                                                                                                         |
| `app/shared/utils/route.ts`              | `resolveLocaleAndSlug`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                                                                                                       |
| `app/shared/components/content-link.tsx` | `ContentLink`: a content link through React Router's `Link`, or a plain `<a>` for a URL outside the site                                                                                                                                                                                                                                                      |
| `app/shared/components/rich-text/`       | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each                                                                |

## Learn more

- [Localess React docs — React Router, prerendered](https://github.com/localess/localess-js/blob/main/packages/react/docs/react-router.md#ssg-prerendered-pages)
