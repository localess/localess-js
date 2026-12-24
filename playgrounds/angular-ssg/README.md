# Localess + Angular (SSG / Static)

The static-prerender counterpart to the `angular-ssr` playground: the **same application code**, built with `outputMode: "static"` so
`ng build` emits plain HTML files instead of a Node server. Deploy `dist/angular-ssg/browser/` to any static host — S3, Firebase Hosting,
Netlify, GitHub Pages, nginx.

See [`@localess/angular`'s docs](https://github.com/localess/localess-js/blob/main/packages/angular/docs) for the full API this playground
exercises.

## What this demonstrates

- **`@localess/angular` under a fully static deployment** — no request-time server anywhere in the pipeline, content baked into HTML at
  build time
- **Build-time route enumeration** via `getPrerenderParams()` in `src/app/app.routes.server.ts`, which runs in Angular's injector context
  and so can call `LocalessContentService.links()` to discover every document slug in the space
- **Visual Editor sync still works.** Unlike a static-exported React app, Angular ships a live application to the browser, so
  `enableSync: true` and `<ll-document>` keep functioning against a static host — the prerendered HTML hydrates and then responds to editor
  `input`/`change` events as usual
- Everything the `angular-ssr` playground shows — `provideLocaless()` with `withLocalessComponents()` (eager + lazy),
  `provideLocalessClient()`, `[llComponent]`, `data-ll-*` targeting, locale-aware nav, dark-mode `ThemeService`
- **A block with no component renders nothing**: `withLocalessComponents({...}, false)` in `src/app/app.config.ts`, where `angular-ssr`
  shows a message naming the schema
- **Translations** for interface text: `src/app/app.component.ts` loads `LocalessTranslationService.fetch()` for the URL's locale in a
  `resource()`, and the nav names each locale from the `locale.<id>` keys (`localeName()` in `src/app/shared/utils/locales.ts`), or by its
  own name while they load or when Localess can't serve them (`loadedTranslations`). The translations the prerender fetched reach the
  browser through `TransferState`, so hydration does not fetch them again
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with `redirectTo` in
  `src/app/app.routes.ts`, prerendered as a meta refresh, a path outside every locale is a 404, and content links keep the page's locale
  (`localeHref()` in `src/app/shared/utils/route.ts` prefixes what `findLink` returns), and a site path goes through `routerLink`
  (`isRouterPath()`), so following one navigates client-side; the header's locale links go through `routerLink` as well
- **No token in the browser**: `provideLocalessClient()` is in `src/app/app.config.server.ts` only. After a click on a `routerLink`, the
  browser requests the next page from this site and `LocalessContentService` reads its content, and the translations, from that page
- **When the next page cannot be requested**, it is loaded in full instead: `withNavigationErrorHandler()` in `src/app/app.config.ts` calls
  `loadFailedNavigationInFull()` (`src/app/shared/utils/navigation.ts`) when a navigation fails, so the browser gets the prerendered page.
  It does nothing on the page's first navigation, which would reload the page forever

## How it differs from `angular-ssr`

The app source is identical except for `app.routes.server.ts`. `LOCALESS_PREVIEW` is read by the build here, and by the running server
there. Only the build shape changes:

|                             | `angular-ssr`                             | `angular-ssg`                                          |
| --------------------------- | ----------------------------------------- | ------------------------------------------------------ |
| `outputMode` (angular.json) | `"server"`                                | `"static"`                                             |
| `ssr.entry`                 | `src/server.ts`                           | — (no `src/server.ts`, no `express`)                   |
| `app.routes.server.ts`      | `RenderMode.Prerender`, no params         | adds `getPrerenderParams()` + `PrerenderFallback.None` |
| Output                      | `dist/.../browser` + `dist/.../server`    | `dist/.../browser` only                                |
| Serving                     | `node dist/angular-ssr/server/server.mjs` | any static file host                                   |

A static build has no request-time server, so every navigable URL needs its own HTML file — that's the whole reason `getPrerenderParams()`
exists here. `PrerenderFallback.None` makes any other URL a 404: a document published _after_ the build needs a new build. Have your host
answer `404` for a missing file, not a page with `200`.

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200) — `ng serve` behaves the same as in the SSR playground.

To produce and check the static output:

```bash
npm run build        # writes dist/angular-ssg/browser
npm run serve:static # plain file server on http://localhost:4000
```

The build prints `Prerendered N static routes` and writes `dist/angular-ssg/prerendered-routes.json` listing them.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `provideLocaless()`, in `src/app/app.config.ts`, with your own, and set your token in the
`LOCALESS_API_TOKEN` variable when you build: without it, `src/app/app.config.server.ts` falls back to the mock Localess API's. Only the
build loads that file, so the token is in no file of the site.

With `LOCALESS_PREVIEW=true` the build prerenders drafts: for a static site only editors can open, since the drafts are in its HTML.

Then set `SPACE_DEFAULT_LOCALE` in `src/app/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav
reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                   | Shows                                                                                                                                                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/app.routes.server.ts`         | `getPrerenderParams()` enumerating every locale × slug from `LocalessContentService.links()`                                                                                                                                                                                                            |
| `angular.json`                         | `outputMode: "static"` with a `server` entry for prerendering, and no `ssr.entry`                                                                                                                                                                                                                       |
| `src/app/app.config.server.ts`         | `provideLocalessClient()` with the token, which only the build loads                                                                                                                                                                                                                                    |
| `src/app/app.config.ts`                | `provideLocaless()`, `withLocalessComponents()`                                                                                                                                                                                                                                                         |
| `src/app/app.routes.ts`                | Route resolver calling `LocalessContentService.contentBySlug()` and handling `LocalessApiError` 404s                                                                                                                                                                                                    |
| `src/app/slug/slug.component.html`     | `<ll-document>` usage                                                                                                                                                                                                                                                                                   |
| `src/app/shared/utils/route.ts`        | `resolveLocaleAndSlug` — the same locale/slug split the prerender params mirror; and `localeHref()`, which gives content links the page's locale                                                                                                                                                        |
| `src/app/shared/utils/navigation.ts`   | `loadFailedNavigationInFull()`: loads the URL of a navigation that failed in the browser as a full page                                                                                                                                                                                                 |
| `src/app/shared/components/rich-text/` | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichTextComponent`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each |

## Learn more

- [Localess Angular docs](https://github.com/localess/localess-js/blob/main/packages/angular/docs/angular-cli.md#ssg-prerendered-pages)
- [Angular prerendering (SSG) docs](https://angular.dev/guide/prerendering)
