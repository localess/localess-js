# Localess + AnalogJS (SSR)

An [AnalogJS](https://analogjs.org) application — the Angular meta-framework powered by Vite — rendering
[Localess](https://github.com/localess/localess) content via `@localess/angular`. Server-rendered through Analog's Nitro server.

Its static counterpart is [`../analog-ssg`](../analog-ssg), whose application code is **byte-identical**; only `vite.config.ts` differs. See
[`@localess/angular`'s docs](https://github.com/localess/localess-js/blob/main/packages/angular/docs) for the full API.

## What this demonstrates

- `@localess/angular` running under a **Vite + Nitro** build pipeline rather than the Angular CLI — the same `provideLocaless()` and
  `provideLocalessClient()` setup works unchanged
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
- **When Localess fails in the browser**, following a link loads its page in full instead: `withNavigationErrorHandler()` in
  `src/app/app.config.ts` calls `loadFailedNavigationInFull()` (`src/app/shared/utils/navigation.ts`) when a navigation fails, so the server
  renders the page, answering `500` if it cannot reach Localess either. It does nothing on the page's first navigation, which would reload
  the page forever
- **When Localess fails**, a page answers `500`: `withNavigationErrorHandler()` in `src/app/app.config.ts` sets it with `injectResponse()`,
  since Analog would otherwise render an empty page with `200`

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or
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

`src/app/app.config.server.ts` then adds a `provideLocalessClient()` with a Preview token, which replaces the one of `app.config.ts` on the
server: it reads drafts (`version: 'draft'`) and keeps no cache, so a reload shows what was just saved. With the mock, Home's title ends in
"(draft)", and `/en/blog/upcoming`, which was never published, is a page instead of a 404. A click would fetch the next page in the browser
with the Public token, and show published content, so `draftPageFromServer` (`src/app/shared/utils/drafts.ts`), a guard on the catch-all
page, loads it in full from the server. The public deployment keeps navigating in the browser.

## Point it at your own Localess space

Edit `src/app/shared/utils/localess-config.ts` — replace `origin`, `spaceId`, and `LOCALESS_PUBLIC_TOKEN` (pre-filled with the mock Localess
API's values). The browser holds this token, so use a Public one. The Preview token is in `src/app/app.config.server.ts`; in a real site,
read it from the environment. The rest of the options live in `provideLocaless()` in `src/app/app.config.ts`.

Then set `SPACE_DEFAULT_LOCALE` in `src/app/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav
reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                      | Shows                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/pages/[...slug].page.ts`         | Catch-all file route, `routeMeta` resolver, `<ll-document>`                                                                                                                                                                                                                                             |
| `src/app/app.config.ts`                   | `provideFileRouter()` alongside `provideLocaless()` / `withLocalessComponents()` and `provideLocalessClient()`                                                                                                                                                                                          |
| `src/app/app.config.server.ts`            | `provideLocalessClient()` with a Preview token, and drafts, with `LOCALESS_PREVIEW`                                                                                                                                                                                                                     |
| `src/app/shared/utils/localess-config.ts` | The space and the Public token, shared with the static playground's build step                                                                                                                                                                                                                          |
| `src/app/shared/utils/route.ts`           | `resolveLocaleAndSlug` + `segmentsFromUrl`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                             |
| `src/app/shared/utils/drafts.ts`          | `draftPageFromServer`: on a preview deployment, opens the next page from the server, so it shows its draft                                                                                                                                                                                              |
| `src/app/shared/utils/navigation.ts`      | `loadFailedNavigationInFull()`: loads the URL of a navigation that failed in the browser as a full page                                                                                                                                                                                                 |
| `vite.config.ts`                          | Analog plugin, plus the monorepo-only `@localess/angular` alias                                                                                                                                                                                                                                         |
| `src/app/shared/components/rich-text/`    | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichTextComponent`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each |

## Two things worth knowing

**Resolvers must read `state.url`, not `route.url`.** For Analog's catch-all route, `ActivatedRouteSnapshot.url` and `.params` are both
empty — the matched segments are only on the `RouterStateSnapshot`. That's what `segmentsFromUrl(state.url)` is for.

**Analog also offers `.server.ts` `load` functions** (read with `injectLoad`), which run server-only, so no token would reach the browser.
This playground deliberately uses a route resolver instead, so the Localess usage stays identical to the Angular CLI playgrounds and keeps
`TransferState` hydration. See [Analog's data-fetching docs](https://analogjs.org/docs/features/data-fetching/server-side-data-fetching).

## Monorepo note

`vite.config.ts` aliases `@localess/angular` to `../../packages/angular/dist`, with a matching `paths` entry in `tsconfig.json`. An app
installing `@localess/angular` from npm needs neither.

## Learn more

- [Localess Angular docs](https://github.com/localess/localess-js/blob/main/docs/angular.md)
- [AnalogJS docs](https://analogjs.org/docs)
