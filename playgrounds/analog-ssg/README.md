# Localess + AnalogJS (SSG / Static)

The static-prerender counterpart to the [`analog-ssr`](../analog-ssr) playground: the **same application code**, built with `static: true`
so the build emits plain HTML and no server. Deploy `dist/analog/public/` to any static host.

Every file under `src/` is byte-identical to the `analog-ssr` playground — the entire difference is in `vite.config.ts`.

## What this demonstrates

- `@localess/angular` under a fully static AnalogJS deployment — content baked into HTML at build time, no request-time server
- **Build-time route enumeration** in `vite.config.ts`: `prerender.routes` accepts an async function, which queries
  `localessClient.getLinks()` for every document slug
- The integration-point contrast with the Angular CLI playground: `angular-ssg` enumerates routes via `getPrerenderParams()` _inside
  Angular's injector_ using `LocalessContentService`, while Analog does it in the **Vite config — plain Node, no injector** — so it uses
  `@localess/client` directly
- Visual Editor sync still works, since Analog ships a live Angular app that hydrates the prerendered HTML
- **Translations** for interface text: `src/app/app.ts` loads `LocalessTranslationService.fetch()` for the URL's locale in a `resource()`,
  and the nav names each locale from the `locale.<id>` keys (`localeName()` in `src/app/shared/utils/locales.ts`), or by its own name while
  they load or when Localess can't serve them (`loadedTranslations`). The translations the prerender fetched reach the browser through
  `TransferState`, so hydration does not fetch them again
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with Nitro's `routeRules` in
  `vite.config.ts`, prerendered as a meta refresh, a path outside every locale is a 404, and content links keep the page's locale
  (`localeHref()` in `src/app/shared/utils/route.ts` prefixes what `findLink` returns), and a site path goes through `routerLink`
  (`isRouterPath()`), so following one navigates client-side; the header's locale links go through `routerLink` as well
- **No token in the browser**: `provideLocalessClient()` is in `src/app/app.config.server.ts` only. After a click on a `routerLink`, the
  browser requests the next page from this site and `LocalessContentService` reads its content, and the translations, from that page
- **When the next page cannot be requested**, it is loaded in full instead: `withNavigationErrorHandler()` in `src/app/app.config.ts` calls
  `loadFailedNavigationInFull()` (`src/app/shared/utils/navigation.ts`) when a navigation fails, so the browser gets the prerendered page.
  It does nothing on the page's first navigation, which would reload the page forever
- **When Localess fails, the build fails**: `withNavigationErrorHandler()` in `src/app/app.config.ts` gives the page a `500`, and
  `prerender.failOnError` in `vite.config.ts` makes Nitro stop on it rather than log it and publish the site without that page

## How it differs from `analog-ssr`

|                   | `analog-ssr`                                                | `analog-ssg`                                      |
| ----------------- | ----------------------------------------------------------- | ------------------------------------------------- |
| `analog()` plugin | `analog()`                                                  | `analog({ static: true, prerender: { routes } })` |
| Route discovery   | per request                                                 | `localessClient.getLinks()` at build time         |
| Output            | `dist/analog/public` + Nitro server in `dist/analog/server` | `dist/analog/public` only                         |
| Serving           | `node dist/analog/server/index.mjs`                         | any static file host                              |

`ssr` stays enabled — that is what renders the pages at build time. `static: true` only removes the runtime server.

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

To produce and check the static output:

```bash
npm run build     # writes dist/analog/public
npm run preview   # plain file server on http://localhost:4000
```

## Point it at your own Localess space

Edit `src/app/shared/utils/localess-config.ts` (`origin` and `spaceId`), which both `src/app/app.config.ts` and `vite.config.ts` import, and
set your token in the `LOCALESS_API_TOKEN` variable when you build: without it, `src/server/localess-client.ts` falls back to the mock
Localess API's. Only the build loads that file, for `src/app/app.config.server.ts`, which prerenders the pages, and `vite.config.ts`, which
lists them. The token is in no file of the site.

With `LOCALESS_PREVIEW=true` the build prerenders drafts: for a static site only editors can open, since the drafts are in its HTML.

Then set `SPACE_DEFAULT_LOCALE` in `src/app/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav
reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                      | Shows                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vite.config.ts`                          | `static: true` + `prerender.routes` enumerating every locale × slug via `@localess/client`                                                                                                                                                                                                              |
| `src/server/localess-client.ts`           | The token, and drafts, with `LOCALESS_PREVIEW`; never in the browser                                                                                                                                                                                                                                    |
| `src/app/shared/utils/localess-config.ts` | The space, shared by app and build                                                                                                                                                                                                                                                                      |
| `src/app/pages/[...slug].page.ts`         | Catch-all file route, `routeMeta` resolver, `<ll-document>`                                                                                                                                                                                                                                             |
| `src/app/shared/utils/navigation.ts`      | `loadFailedNavigationInFull()`: loads the URL of a navigation that failed in the browser as a full page                                                                                                                                                                                                 |
| `src/app/shared/components/rich-text/`    | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichTextComponent`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each |

## Learn more

- [Localess Angular docs](https://github.com/localess/localess-js/blob/main/packages/angular/docs/analog.md#ssg-prerendered-pages)
- [AnalogJS static site generation](https://analogjs.org/docs/features/server/static-site-generation)
