# Localess + React Router (SPA mode)

A browser-only [React Router](https://reactrouter.com) app in framework mode: `ssr: false` without `prerender` in `react-router.config.ts`,
which React Router calls SPA mode. No page is rendered on a server or at build time: every page reads Localess in the browser, with a
**Public** token, through `@localess/react`. The rendered counterparts are `react-router-ssr` and `react-router-ssg`; `react-spa` is the
same app with Vite alone and React Router as a library.

## What this demonstrates

- `app/shared/localess.ts` creates the client with `localessClient()` and a **Public** token, which is in the bundle every visitor
  downloads. It is no `.server` file: the browser needs it
- The same `localess()` Vite plugin as `react-router-ssr`: it registers the components of `app/components/localess/`, and `app/root.tsx`
  imports `virtual:localess`. It takes no token
- Fetching with a route's `clientLoader` in `app/routes/catch-all.tsx`, which runs in the browser on every navigation. SPA mode refuses a
  `loader` there. Its `ErrorBoundary` shows the missing page (`data-e2e="not-found"`) or that Localess is down (`data-e2e="error"`), under
  the header
- `Layout` in `app/root.tsx` holds the HTML around the page and nothing that depends on the URL, since the build renders it once for all of
  them. The header is in the default export, which only the browser renders
- **Translations** for the header: the root route's `clientLoader` reads `getTranslations()` for the URL's locale, and names each locale
  from the `locale.<id>` keys (`localeName()` in `app/shared/utils/locales.ts`), falling back to the built-in names when they cannot load.
  `shouldRevalidate` runs it again when the locale changes, which React Router does not do by itself with `ssr: false`
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` in `app/routes/index.tsx`, a path outside
  every locale is the missing page, and content links keep the page's locale (`localeHref()` in `app/shared/utils/route.ts`) and go through
  the router (`app/shared/components/content-link.tsx`)
- **Live editing in the Visual Editor:** `enableSync: true` in `localess()`, and the default export's `LocalessDocument`

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground points at it
(`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Run `npm run build` to build the app into `build/client/`. A host must answer every path with its `index.html`, as an SPA needs.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `vite.config.ts` and in `app/shared/localess.ts`, and `token` in the latter, with your own, and keep the
token a **Public** one. Then set `SPACE_DEFAULT_LOCALE` in `app/shared/utils/locales.ts` to your space's default locale, and add the
translation keys the header reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                     | Shows                                                                                                                                                                                         |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `react-router.config.ts`                 | SPA mode: `ssr: false`, without `prerender`                                                                                                                                                   |
| `app/shared/localess.ts`                 | `localessClient()` with a Public token                                                                                                                                                        |
| `vite.config.ts`                         | The `localess()` plugin, with `enableSync: true`                                                                                                                                              |
| `app/root.tsx`                           | `virtual:localess`, the HTML shell, and the header with its translations, read in the browser                                                                                                 |
| `app/routes/catch-all.tsx`               | `clientLoader`, the document, and the missing page and error message in `ErrorBoundary`                                                                                                       |
| `app/routes/index.tsx`                   | `/` to the default locale                                                                                                                                                                     |
| `app/components/localess/`               | The schema components, registered by `componentsDir` and the `components` entries in `vite.config.ts`                                                                                         |
| `app/shared/components/content-link.tsx` | A content link through React Router's `Link`, or a plain `<a>` for a URL outside the site                                                                                                     |
| `app/shared/components/rich-text/`       | Rich text and markdown with other elements, on `/en/rich-text`: the ones this app chose in `SiteRichText`, every element replaced in `every-element`, and attributes on each in `variants.ts` |

## Learn more

- [Localess React docs: React Router as a browser-only app](https://github.com/localess/localess-js/blob/main/packages/react/docs/react-router.md#spa-one-page-rendered-in-the-browser)
