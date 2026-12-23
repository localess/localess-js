# Localess + React (SPA)

A browser-only React app: [Vite](https://vite.dev), scaffolded with `create-vite`'s `react-ts` template, and
[React Router](https://reactrouter.com) in data mode (`createBrowserRouter`). Nothing is rendered on a server or at build time: every page
reads Localess in the browser, with a **public** token, through `@localess/react`. TailwindCSS for styling.

## What this demonstrates

- `src/localess.ts` creates the client with `localessClient()` and a **public** token, which is in the bundle every visitor downloads
- `defineLocaless()` called once in `src/main.tsx`, before the app renders, with a hand-written component map and `enableSync` for the
  Visual Editor's live edits. It takes no token
- Fetching in the browser with a route's `loader` in `src/pages/content-page.tsx`. The router shows the page once its document is there,
  rendered with `<LocalessDocument>`, and `ContentError` when the loader threw: a missing page (`data-e2e="not-found"`) or Localess being
  down (`data-e2e="error"`), which a browser-only app has no server to answer for. Other ways, such as TanStack Query, SWR or `useEffect`,
  are in [the React docs](https://github.com/localess/localess-js/blob/main/packages/react/docs/browser-fetching.md)
- **Translations** for the header: the layout route's `loader` in `src/layout.tsx` reads `getTranslations()` for the URL's locale, and names
  each locale from the `locale.<id>` keys (`localeName()` in `src/utils/locales.ts`), falling back to the built-in names when they cannot
  load. `shouldRevalidate` in `src/router.tsx` runs it again when the locale changes, which the router does not do by itself: the locale is
  in the child route's part of the URL
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` in `src/router.tsx`, a path outside every
  locale is the missing page, and content links keep the page's locale (`localeHref()` in `src/utils/route.ts`) and go through the router
  (`src/components/content-link.tsx`)
- oxlint, as the template sets it up

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground points at it
(`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Run `npm run build` to build the app into `dist/`, and `npm run preview` to serve it. A host must answer every path with `index.html`, as an
SPA needs.

## Point it at your own Localess space

Replace `origin`, `spaceId` and `token` in `src/localess.ts` with your own, and keep the token a **Public** one. Then set
`SPACE_DEFAULT_LOCALE` in `src/utils/locales.ts` to your space's default locale, and add the translation keys the header reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                              | Shows                                                                                                                                                                                                                                                                                          |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/localess.ts`                 | The space, and `localessClient()` with a public token                                                                                                                                                                                                                                          |
| `src/main.tsx`                    | `defineLocaless()` with the component map                                                                                                                                                                                                                                                      |
| `src/router.tsx`                  | The routes with their loaders, `/` to the default locale, and when the translations load again                                                                                                                                                                                                 |
| `src/pages/content-page.tsx`      | `contentLoader`, the document, and the missing page and error message in `ContentError`                                                                                                                                                                                                        |
| `src/layout.tsx`                  | `layoutLoader`: translations for the header, read in the browser; and the active-locale nav                                                                                                                                                                                                    |
| `src/components/localess/`        | The schema components                                                                                                                                                                                                                                                                          |
| `src/components/content-link.tsx` | A content link through the router, or a plain anchor for a URL or `#`                                                                                                                                                                                                                          |
| `src/components/rich-text/`       | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each |
