# Localess + Nuxt (SPA)

A browser-only [Nuxt](https://nuxt.com/) app: `ssr: false` in `nuxt.config.ts`, built with `nuxt generate` for a static host. No page is
rendered on a server or at build time: every page reads Localess in the browser, with a **Public** token. The `@localess/nuxt` module, which
wraps `@localess/vue`, sets up the rendering. The rendered counterparts are [`nuxt-ssr`](../nuxt-ssr/README.md) and
[`nuxt-ssg`](../nuxt-ssg/README.md).

## What this demonstrates

- **No token in the `localess` options.** The module would keep it on the server, and this app has none. The Public token is in
  `runtimeConfig.public`, which Nuxt writes into the page every visitor downloads, and `app/composables/useBrowserClient.ts` creates the
  client with it. There are no server routes: no server would answer them
- Fetching with `useAsyncData` in `app/pages/[...slug].vue`, which runs in the browser on every navigation. The page shows the document, the
  missing page (`data-e2e="not-found"`), or that Localess is down (`data-e2e="error"`)
- **One file for every path:** the `prerender:routes` hook clears the list of pages, so the build writes `200.html`, an empty page the host
  answers every path with, and reads nothing from Localess
- Components registered from `app/components/localess/` by `componentsDir`, as in `nuxt-ssg`. `ClientNote.client.vue` shows at once here,
  since the browser renders everything; `Chart.server.vue` is skipped with a build warning
- **Translations** for the header: `app/app.vue` reads `getTranslations()` for the URL's locale in the browser, and names each locale from
  the `locale.<id>` keys (`localeName()` in `shared/utils/locales.ts`), falling back to the built-in names when they cannot load
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` in `app/pages/index.vue`, a path outside
  every locale is the missing page, and content links keep the page's locale (`localeHref()` in `shared/utils/route.ts`) and go through
  `<NuxtLink>`
- **Live editing in the Visual Editor:** `enableSync: true` in `nuxt.config.ts`, and `LocalessDocument` applies the editor's edits

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground points at it
(`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Run `npm run build` (`nuxt generate`) to build the app into `.output/public/`. A host must answer every path it has no file for with
`200.html`, as an SPA needs.

## Point it at your own Localess space

In `nuxt.config.ts`, replace `origin` and `spaceId`, and `localessToken` with your own **Public** token, or set `NUXT_PUBLIC_LOCALESS_TOKEN`
in the build. Then set `SPACE_DEFAULT_LOCALE` in `shared/utils/locales.ts` to your space's default locale, and add the translation keys the
header reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                  | Shows                                                                                                                                                                                                                |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nuxt.config.ts`                      | `ssr: false`, the `localess` options without a token, the Public token, and the hook that clears the pages                                                                                                           |
| `app/composables/useBrowserClient.ts` | `localessClient()` with the Public token                                                                                                                                                                             |
| `app/pages/[...slug].vue`             | The fetch, the document, and the missing page and error message                                                                                                                                                      |
| `app/pages/index.vue`                 | `/` to the default locale                                                                                                                                                                                            |
| `app/app.vue`                         | The header with its translations, read in the browser                                                                                                                                                                |
| `app/components/localess/`            | The schema components, registered by `componentsDir` and the `components` entries in `nuxt.config.ts`                                                                                                                |
| `app/components/rich-text/`           | Rich text and markdown with other elements, on `/en/rich-text`: the ones this app chose in `SiteRichText`; `app/utils/rich-text-elements.ts` replaces every element, `rich-text-variants.ts` adds attributes to each |

## Learn more

- [Localess Nuxt docs: Without server rendering](https://github.com/localess/localess-js/blob/main/packages/nuxt/docs/fetching.md#without-server-rendering-ssr-false)
