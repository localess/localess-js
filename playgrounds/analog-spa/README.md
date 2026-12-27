# Localess + AnalogJS (SPA)

A browser-only [AnalogJS](https://analogjs.org) app: `ssr: false` in `vite.config.ts`, and no Nitro server. No page is rendered on a server
or at build time: every page reads Localess in the browser, with a **Public** token, through `@localess/angular`. The rendered counterparts
are [`analog-ssr`](../analog-ssr) and [`analog-ssg`](../analog-ssg); [`angular-spa`](../angular-spa) is the same app with the Angular CLI.

## What this demonstrates

- Both providers in `src/app/app.config.ts`: `provideLocaless()`, which renders and takes no token, with the components and `enableSync` for
  the Visual Editor's live edits, and `provideLocalessClient()`, which fetches, with a **Public** token, which is in the bundle every
  visitor downloads. There is no `app.config.server.ts`, no `main.server.ts` and no `nitro()` plugin
- Fetching in the resolver of `src/app/pages/[...slug].page.ts`, with `LocalessContentService`: it tells a missing page (`LocalessApiError`
  with `status === 404`, `data-e2e="not-found"`) from Localess being down (anything else, `data-e2e="error"`), which a browser-only app has
  no server to answer for. It reads the slug from the router state: a catch-all page's own `url` is empty in Analog
- **Translations** for the header: `src/app/app.ts` loads `LocalessTranslationService.fetch()` for the URL's locale in a `resource()`, and
  names each locale from the `locale.<id>` keys (`localeName()` in `src/app/shared/utils/locales.ts`), falling back to the built-in names
  when they cannot load
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` in `src/app/pages/index.page.ts`, a path
  outside every locale is the missing page, and content links keep the page's locale (`localeHref()` in `src/app/shared/utils/route.ts`) and
  go through `routerLink`
- **Types are checked by `npm run typecheck`**, with Angular's compiler (`ngc`): Analog's build skips them

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground points at it
(`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Run `npm run build` to build the app into `dist/`. A host must answer every path it has no file for with `index.html`, as an SPA needs.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `provideLocaless()` and `token` in `provideLocalessClient()`, both in `src/app/app.config.ts`, with your
own, and keep the token a **Public** one. Then set `SPACE_DEFAULT_LOCALE` in `src/app/shared/utils/locales.ts` to your space's default
locale, and add the translation keys the header reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's
`name`.

## Key files

| File                                   | Shows                                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `vite.config.ts`                       | `ssr: false`, without the `nitro()` plugin                                                             |
| `src/app/app.config.ts`                | `provideLocaless()` with `withLocalessComponents()`, and `provideLocalessClient()` with a Public token |
| `src/app/pages/[...slug].page.ts`      | The resolver, `<ll-document>`, the missing page and the error message                                  |
| `src/app/pages/index.page.ts`          | `/` to the default locale                                                                              |
| `src/app/app.ts`                       | The header's translations and the active locale                                                        |
| `src/app/shared/components/localess/`  | The registered schema components                                                                       |
| `src/app/shared/components/rich-text/` | Rich text and markdown with other elements, on `/en/rich-text`                                         |

## Learn more

- [Localess Angular docs: AnalogJS as a browser-only app](https://github.com/localess/localess-js/blob/main/packages/angular/docs/analog.md#spa-rendered-in-the-browser)
