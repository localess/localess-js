# Localess + AnalogJS (SSR)

An [AnalogJS](https://analogjs.org) application — the Angular meta-framework powered by Vite — rendering
[Localess](https://github.com/localess/localess) content via `@localess/angular`. Server-rendered through Analog's Nitro server.

Its static counterpart is [`../analog-ssg`](../analog-ssg), whose application code is **byte-identical**; only `vite.config.ts` differs. See
[`@localess/angular`'s docs](https://github.com/localess/localess-js/blob/main/packages/angular/docs) for the full API.

## What this demonstrates

- `@localess/angular` running under a **Vite + Nitro** build pipeline rather than the Angular CLI — the same `provideLocaless()` in
  `app.config.ts` and `provideLocalessClient()` in `app.config.server.ts` work unchanged
- Analog's **file-based routing**: `src/app/pages/[...slug].page.ts` is a catch-all route with a default-exported standalone component
- Data fetching through Analog's `routeMeta` **resolver**, calling `LocalessContentService.contentBySlug()` — so server→browser
  `TransferState` hydration and Visual Editor sync keep working exactly as in the Angular CLI playgrounds
- `withLocalessComponents()` schema-to-component mapping (eager `Page`; lazy `Button`, and the components of the mock's field-kind documents
  (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`), some serving several schemas) and `<ll-document>` with
  `data-ll-*` Visual Editor targeting
- **Translations** for interface text: `src/app/app.ts` loads `LocalessTranslationService.fetch()` for the URL's locale in a `resource()`,
  and the nav names each locale from the `locale.<id>` keys (`localeName()` in `src/app/shared/utils/locales.ts`), or by its own name while
  they load or when Localess can't serve them (`loadedTranslations`). The server's translations reach the browser through `TransferState`,
  so hydration does not fetch them again
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with Nitro's `routeRules` in
  `vite.config.ts`, a path outside every locale or a missing document answers 404 (the page's resolver sets it with `injectResponse()`), and
  content links keep the page's locale (`localeHref()` in `src/app/shared/utils/route.ts` prefixes what `findLink` returns), and a site path
  goes through `routerLink` (`isRouterPath()`), so following one navigates client-side; the header's locale links go through `routerLink` as
  well
- **No token in the browser**: `provideLocalessClient()` is in `src/app/app.config.server.ts` only. After a click on a `routerLink`, the
  browser requests the next page from this site and `LocalessContentService` reads its content, and the translations, from that page
- **When the next page cannot be requested**, it is loaded in full instead: `withNavigationErrorHandler()` in `src/app/app.config.ts` calls
  `loadFailedNavigationInFull()` (`src/app/shared/utils/navigation.ts`) when a navigation fails, so the server renders the page, answering
  `500` if it cannot reach Localess. It does nothing on the page's first navigation, which would reload the page forever
- **When Localess fails**, a page answers `500`: `withNavigationErrorHandler()` in `src/app/app.config.ts` sets it with `injectResponse()`,
  since Analog would otherwise render an empty page with `200`

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)). In CI, `npm run test:playgrounds` builds it, starts its server
and checks every page it answers.

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

For the production SSR build:

```bash
npm run build     # dist/analog/public (client) + dist/analog/server (Nitro)
npm run preview   # node dist/analog/server/index.mjs
```

## Preview deployment

Editors need to see drafts, visitors must not. So a real site is deployed twice: the public site, and a preview deployment that editors open
in the Visual Editor. This playground reads `LOCALESS_PREVIEW` when its server starts, so one build can serve as either:

```bash
npm run build
LOCALESS_PREVIEW=true npm run preview
```

`src/server/localess-client.ts` then asks for drafts (`version: 'draft'`, which needs a Preview token) and keeps no cache, so a reload shows
what was just saved. With the mock, Home's title ends in "(draft)", and `/en/blog/upcoming`, which was never published, is a page instead of
a 404. A click keeps showing drafts: the browser reads the next page's content from that page.

## Point it at your own Localess space

Edit `src/app/shared/utils/localess-config.ts` (`origin` and `spaceId`), and set your token in the `LOCALESS_API_TOKEN` variable when the
server starts: without it, `src/server/localess-client.ts` falls back to the mock Localess API's. Only the server loads that file, through
`src/app/app.config.server.ts`, so the token is in nothing a browser gets. The rest of the options live in `provideLocaless()` in
`src/app/app.config.ts`.

Then set `SPACE_DEFAULT_LOCALE` in `src/app/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav
reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                      | Shows                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/pages/[...slug].page.ts`         | Catch-all file route, `routeMeta` resolver, `<ll-document>`                                                                                                                                                                                                                                             |
| `src/app/app.config.ts`                   | `provideFileRouter()` alongside `provideLocaless()` / `withLocalessComponents()`                                                                                                                                                                                                                        |
| `src/app/app.config.server.ts`            | `provideLocalessClient()`, which fetches, on the server only                                                                                                                                                                                                                                            |
| `src/server/localess-client.ts`           | The token, and drafts, with `LOCALESS_PREVIEW`; never in the browser                                                                                                                                                                                                                                    |
| `src/app/shared/utils/localess-config.ts` | The space, shared with the static playground's build step                                                                                                                                                                                                                                               |
| `src/app/shared/utils/route.ts`           | `resolveLocaleAndSlug` + `segmentsFromUrl`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                             |
| `src/app/shared/utils/navigation.ts`      | `loadFailedNavigationInFull()`: loads the URL of a navigation that failed in the browser as a full page                                                                                                                                                                                                 |
| `vite.config.ts`                          | Analog plugin, plus the monorepo-only `@localess/angular` alias                                                                                                                                                                                                                                         |
| `src/app/shared/components/rich-text/`    | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichTextComponent`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each |

## Two things worth knowing

**Resolvers must read `state.url`, not `route.url`.** For Analog's catch-all route, `ActivatedRouteSnapshot.url` and `.params` are both
empty — the matched segments are only on the `RouterStateSnapshot`. That's what `segmentsFromUrl(state.url)` is for.

**Analog also offers `.server.ts` `load` functions** (read with `injectLoad`), which run server-only. This playground deliberately uses a
route resolver instead, so the Localess usage stays identical to the Angular CLI playgrounds; the token stays on the server either way. See
[Analog's data-fetching docs](https://analogjs.org/docs/features/data-fetching/server-side-data-fetching).

## Monorepo note

`vite.config.ts` aliases `@localess/angular` to `../../packages/angular/dist`, with a matching `paths` entry in `tsconfig.json`. An app
installing `@localess/angular` from npm needs neither.

## Learn more

- [Localess Angular docs](https://github.com/localess/localess-js/blob/main/packages/angular/docs/analog.md#ssr-pages-rendered-on-a-server)
- [AnalogJS docs](https://analogjs.org/docs)
