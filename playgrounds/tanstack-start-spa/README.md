# Localess + TanStack Start (SPA mode)

A browser-only [TanStack Start](https://tanstack.com/start) app: `spa: { enabled: true }` in `vite.config.ts`. No page is rendered on a
server or at build time: every page reads Localess in the browser, with a **Public** token, through `@localess/react`. The rendered
counterparts are `tanstack-start-ssr` and `tanstack-start-ssg`.

## What this demonstrates

- `src/shared/localess.ts` creates the client with `localessClient()` and a **Public** token, which is in the bundle every visitor
  downloads. It is no `.server` file, and there are no server functions: no server would answer them
- The same `localess()` Vite plugin as `tanstack-start-ssr`: it registers the components of `src/components/localess/`, and
  `src/routes/__root.tsx` imports `virtual:localess`. It takes no token
- Fetching with a route's `loader` in `src/routes/_site.$.tsx`, which runs in the browser on every navigation. The route shows its
  `notFoundComponent` for a missing page (`data-e2e="not-found"`) and its `errorComponent` when Localess is down (`data-e2e="error"`),
  under the header
- **The build runs the root route's `loader`**, so the root has none and holds only the HTML around every page. The header is in
  `src/routes/_site.tsx`, a layout route that adds nothing to the URL and that only the browser renders
- **Translations** for the header: that layout's `loader` reads `getTranslations()` for the URL's locale, and names each locale from the
  `locale.<id>` keys (`localeName()` in `src/shared/utils/locales.ts`), falling back to the built-in names when they cannot load.
  `shouldReload: true` runs it again on every navigation, since its match stays the same when the locale changes; the client's cache answers when it did not
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` in `src/routes/index.tsx`, a path outside
  every locale is the missing page, and content links keep the page's locale (`localeHref()` in `src/shared/utils/route.ts`) and go through
  the router (`src/shared/components/content-link.tsx`)
- **Live editing in the Visual Editor:** `enableSync: true` in `localess()`, and the `LocalessDocument` in `src/routes/_site.$.tsx`

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground points at it
(`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run `npm run build` to build the app into `dist/client/`. A host must answer every path
it has no file for with `_shell.html`, as an SPA needs.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `vite.config.ts` and in `src/shared/localess.ts`, and `token` in the latter, with your own, and keep the
token a **Public** one. Then set `SPACE_DEFAULT_LOCALE` in `src/shared/utils/locales.ts` to your space's default locale, and add the
translation keys the header reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                     | Shows                                                                                                                                                                                         |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vite.config.ts`                         | SPA mode, and the `localess()` plugin with `enableSync: true`                                                                                                                                 |
| `src/shared/localess.ts`                 | `localessClient()` with a Public token                                                                                                                                                        |
| `src/routes/__root.tsx`                  | `virtual:localess`, and the HTML shell the build renders                                                                                                                                      |
| `src/routes/_site.tsx`                   | The header with its translations, read in the browser                                                                                                                                         |
| `src/routes/_site.$.tsx`                 | The `loader`, the document, and the missing page and error message                                                                                                                            |
| `src/routes/index.tsx`                   | `/` to the default locale                                                                                                                                                                     |
| `src/components/localess/`               | The schema components, registered by `componentsDir` and the `components` entries in `vite.config.ts`                                                                                         |
| `src/shared/components/content-link.tsx` | A content link through TanStack Router's `Link`, or a plain `<a>` for a URL outside the site                                                                                                  |
| `src/shared/components/rich-text/`       | Rich text and markdown with other elements, on `/en/rich-text`: the ones this app chose in `SiteRichText`, every element replaced in `every-element`, and attributes on each in `variants.ts` |

## Learn more

- [Localess React docs: TanStack Start as a browser-only app](https://github.com/localess/localess-js/blob/main/packages/react/docs/tanstack-start.md#spa-one-page-rendered-in-the-browser)
