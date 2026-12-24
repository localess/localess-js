# Localess + Angular (SPA)

A browser-only Angular app, as `ng new` makes it without SSR: Angular CLI, no `zone.js`. Nothing is rendered on a server or at build time:
every page reads Localess in the browser, with a **Public** token, through `@localess/angular`. TailwindCSS for styling.

This is the only kind of Angular app with a token in the browser. With server rendering ([`angular-ssr`](../angular-ssr)) or prerendering
([`angular-ssg`](../angular-ssg)) the token stays on the server.

## What this demonstrates

- Both providers in `src/app/app.config.ts`: `provideLocaless()`, which renders and takes no token, with the components and `enableSync` for
  the Visual Editor's live edits, and `provideLocalessClient()`, which fetches, with a **Public** token, which is in the bundle every
  visitor downloads
- Fetching in a route resolver in `src/app/app.routes.ts`, with `LocalessContentService`: it tells a missing page (`LocalessApiError` with
  `status === 404`, `data-e2e="not-found"`) from Localess being down (anything else, `data-e2e="error"`), which a browser-only app has no
  server to answer for
- **Translations** for the header: `src/app/app.component.ts` loads `LocalessTranslationService.fetch()` for the URL's locale in a
  `resource()`, and names each locale from the `locale.<id>` keys (`localeName()` in `src/app/shared/utils/locales.ts`), falling back to the
  built-in names when they cannot load
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` in `src/app/app.routes.ts`, a path outside
  every locale is the missing page, and content links keep the page's locale (`localeHref()` in `src/app/shared/utils/route.ts`) and go
  through `routerLink`
- **Without `zone.js`**, Angular's default for a new app: `@localess/angular` needs no setup for it

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground points at it
(`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200). Run `npm run build` to build the app into `dist/angular-spa/browser/`, and
`npm run serve:static` to serve it. A host must answer every path with `index.html`, as an SPA needs.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `provideLocaless()` and `token` in `provideLocalessClient()`, both in `src/app/app.config.ts`, with your
own, and keep the token a **Public** one. Then set `SPACE_DEFAULT_LOCALE` in `src/app/shared/utils/locales.ts` to your space's default
locale, and add the translation keys the header reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's
`name`.

A Public token reads published content only, so in the Visual Editor a page opens as published, then shows its draft once the editor
connects, and a document that was never published shows the missing page.

## Key files

| File                                   | Shows                                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `src/app/app.config.ts`                | `provideLocaless()` with `withLocalessComponents()`, and `provideLocalessClient()` with a Public token |
| `src/app/app.routes.ts`                | The resolver: content, a missing page, or Localess being down                                          |
| `src/app/slug/slug.component.html`     | `<ll-document>`, the missing page and the error message                                                |
| `src/app/app.component.ts`             | The header's translations and the active locale                                                        |
| `src/app/shared/components/localess/`  | The registered schema components                                                                       |
| `src/app/shared/components/rich-text/` | Rich text and markdown with other elements, on `/en/rich-text`                                         |

## Learn more

- [Localess Angular docs](https://github.com/localess/localess-js/blob/main/packages/angular/docs/angular-cli.md#spa-rendered-in-the-browser)
- [Angular docs](https://angular.dev)
