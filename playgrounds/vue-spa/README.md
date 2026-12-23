# Localess + Vue (SPA)

A browser-only Vue app: [Vite](https://vite.dev) and [Vue Router](https://router.vuejs.org), scaffolded with `create-vue`. Nothing is
rendered on a server or at build time: every page reads Localess in the browser, with a **Public** token, through `@localess/vue`.
TailwindCSS for styling.

## What this demonstrates

- `defineLocaless()` called once in `src/main.ts`: it sets up rendering, with the components and `enableSync` for the Visual Editor's live
  edits, and takes no token
- The client that fetches, in `src/localess.ts`, with a **Public** token, which is in the bundle every visitor downloads
- Components registered from a folder by `@localess/vue/vite`'s `localess({ componentsDir })` in `vite.config.ts`: `Page.vue` serves the
  schema `Page`, and `components` maps the schemas that share a file (`fieldsplain` and `fieldsi18n` to `Fields.vue`, …). The registry
  reaches `main.ts` as `virtual:localess-vue-components`, typed by `@localess/vue/vite/virtual-modules` in `tsconfig.app.json`
- Fetching in the browser in `src/views/ContentView.vue`, with the client of `src/localess.ts`: the view tells a missing page
  (`LocalessApiError` with `status === 404`, `data-e2e="not-found"`) from Localess being down (anything else, `data-e2e="error"`), which a
  browser-only app has no server to answer for
- **Translations** for the header: `src/App.vue` reads `getTranslations()` for the URL's locale in the browser, and names each locale from
  the `locale.<id>` keys (`localeName()` in `src/utils/locales.ts`), falling back to the built-in names when they cannot load
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` in `src/router/index.ts`, a path outside
  every locale is the missing page, and content links keep the page's locale (`localeHref()` in `src/utils/route.ts`) and go through the
  router (`src/components/AppLink.vue`)
- ESLint and oxlint, as `create-vue` sets them up, with `vue/multi-word-component-names` off in `componentsDir`, whose file names are schema
  names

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

Replace `origin` and `spaceId` in `src/localess.ts` and `src/main.ts`, and `token` in the first, and keep it a **Public** one. Then set
`SPACE_DEFAULT_LOCALE` in `src/utils/locales.ts` to your space's default locale, and add the translation keys the header reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                         | Shows                                                                                                                                                                                                                                                                                                                  |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.ts`                | `defineLocaless()`, which takes no token, with the folder's component registry                                                                                                                                                                                                                                         |
| `src/localess.ts`            | The client that fetches, with a Public token                                                                                                                                                                                                                                                                           |
| `vite.config.ts`             | `localess({ componentsDir, components })` from `@localess/vue/vite`                                                                                                                                                                                                                                                    |
| `src/router/index.ts`        | `/` to the default locale, and every other path to `ContentView`                                                                                                                                                                                                                                                       |
| `src/views/ContentView.vue`  | Fetching in the browser, the missing page and the error message                                                                                                                                                                                                                                                        |
| `src/App.vue`                | Translations for the header, read in the browser, and the active-locale nav                                                                                                                                                                                                                                            |
| `src/components/localess/`   | The schema components                                                                                                                                                                                                                                                                                                  |
| `src/components/AppLink.vue` | A content link through the router, or a plain anchor for a URL or `#`                                                                                                                                                                                                                                                  |
| `src/components/rich-text/`  | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `src/utils/rich-text-elements.ts` replaces every element, `rich-text-variants.ts` adds attributes to each |
