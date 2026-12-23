# Localess + Angular (SSR)

An Angular SSR application rendering [Localess](https://github.com/localess/localess) content via `@localess/angular`. See
[`@localess/angular`'s docs](https://github.com/localess/localess-js/blob/main/packages/angular/docs) for the full API this playground
exercises.

## What this demonstrates

- `provideLocaless()` in `src/app/app.config.ts`, which renders and takes no token, with `withLocalessComponents()` for schema-to-component
  mapping (eager and lazy-loaded), and `provideLocalessClient()`, which fetches
- Dynamic schema rendering via the `[llComponent]` directive and `<ll-document>`, with `data-ll-id` / `data-ll-schema` / `data-ll-field`
  attributes for Visual Editor targeting
- `LocalessContentService`'s automatic server→browser `TransferState` hydration — content fetched once on the server is reused on the client
  without a duplicate request
- Active-locale detection via a `Router`-driven signal and active-locale nav link classes, plus a signal-based dark-mode `ThemeService`
  (`src/app/shared/services/theme.service.ts`) — both are UX patterns built on top of the SDK, not part of its public API
- **Translations** for interface text: `src/app/app.component.ts` loads `LocalessTranslationService.fetch()` for the URL's locale in a
  `resource()`, and the nav names each locale from the `locale.<id>` keys (`localeName()` in `src/app/shared/utils/locales.ts`), or by its
  own name while they load or when Localess can't serve them (`loadedTranslations`). The server's translations reach the browser through
  `TransferState`, so hydration does not fetch them again
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with `redirectTo` in
  `src/app/app.routes.ts`, a path outside every locale or a missing document answers 404 (the resolver sets `RESPONSE_INIT`'s status), and
  content links keep the page's locale (`localeHref()` in `src/app/shared/utils/route.ts` prefixes what `findLink` returns), and a site path
  goes through `routerLink` (`isRouterPath()`), so following one navigates client-side; the header's locale links go through `routerLink` as
  well
- **When Localess fails in the browser**, following a link loads its page in full instead: `withNavigationErrorHandler()` in
  `src/app/app.config.ts` calls `loadFailedNavigationInFull()` (`src/app/shared/utils/navigation.ts`) when a navigation fails, so the server
  renders the page, answering `500` if it cannot reach Localess either. It does nothing on the page's first navigation, which would reload
  the page forever
- **When Localess fails**, a page answers `500`: the resolver in `src/app/app.routes.ts` sets it with `RESPONSE_INIT` and renders no
  content, since a resolver error would make Angular's SSR engine hand the request on, and Express answer `404`

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)). In CI, `npm run test:playgrounds` builds it, starts its server
and checks every page it answers.

```bash
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200). For the SSR build: `npm run build` then `npm run serve:ssr`.

## Preview deployment

Editors need to see drafts, visitors must not. So a real site is deployed twice: the public site, and a preview deployment that editors open
in the Visual Editor. This playground reads `LOCALESS_PREVIEW` when its server starts, so one build can serve as either:

```bash
npm run build
LOCALESS_PREVIEW=true npm run serve:ssr
```

`src/app/app.config.server.ts` then adds a `provideLocalessClient()` with a Preview token, which replaces the one of `app.config.ts` on the
server: it reads drafts (`version: 'draft'`) and keeps no cache, so a reload shows what was just saved. With the mock, Home's title ends in
"(draft)", and `/en/blog/upcoming`, which was never published, is a page instead of a 404. A click would fetch the next page in the browser
with the Public token, and show published content, so `draftPageFromServer` (`src/app/shared/utils/drafts.ts`), a guard on the content
route, loads it in full from the server. The public deployment keeps navigating in the browser.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `provideLocaless()` and `token` in `provideLocalessClient()`, both in `src/app/app.config.ts` (pre-filled
with the mock Localess API's values), with your own; the browser holds this token, so use a Public one. The Preview token is in
`src/app/app.config.server.ts`; in a real site, read it from the environment. `angular.json` allows only `localhost` as a host
(`security.allowedHosts`), which Angular SSR checks on every request: add the host you deploy to.

Then set `SPACE_DEFAULT_LOCALE` in `src/app/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav
reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                       | Shows                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/app.config.ts`                    | `provideLocaless()`, `withLocalessComponents()`, `provideLocalessClient()`                                                                                                                                                                                                                              |
| `src/app/app.config.server.ts`             | `provideLocalessClient()` with a Preview token, and drafts, with `LOCALESS_PREVIEW`                                                                                                                                                                                                                     |
| `src/app/app.component.ts`                 | Active-locale signal derived from `Router` events                                                                                                                                                                                                                                                       |
| `src/app/app.component.html`               | Active-locale nav link classes                                                                                                                                                                                                                                                                          |
| `src/app/app.routes.ts`                    | Route resolver calling `LocalessContentService.contentBySlug()`; a `LocalessApiError` 404, or no locale, sets the response status to 404                                                                                                                                                                |
| `src/app/slug/slug.component.html`         | `<ll-document>` usage                                                                                                                                                                                                                                                                                   |
| `src/app/shared/utils/route.ts`            | `resolveLocaleAndSlug`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                                                 |
| `src/app/shared/utils/drafts.ts`           | `draftPageFromServer`: on a preview deployment, opens the next page from the server, so it shows its draft                                                                                                                                                                                              |
| `src/app/shared/utils/navigation.ts`       | `loadFailedNavigationInFull()`: loads the URL of a navigation that failed in the browser as a full page                                                                                                                                                                                                 |
| `src/app/shared/services/theme.service.ts` | Dark-mode toggle (not an SDK feature)                                                                                                                                                                                                                                                                   |
| `src/app/shared/components/localess/`      | The registered schema components: `page` and `button`, and for the mock's field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`) `fields`, `card`, `level`, `target` and `edgecases`, registered lazily in `app.config.ts`                              |
| `src/app/shared/components/rich-text/`     | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichTextComponent`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each |

## Learn more

- [Localess Angular docs](https://github.com/localess/localess-js/blob/main/docs/angular.md)
- [Angular SSR docs](https://angular.dev/guide/ssr)
