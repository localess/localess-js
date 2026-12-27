# Localess + Svelte (SPA)

A browser-only Svelte app: [Vite](https://vite.dev) alone, without SvelteKit, scaffolded with `create-vite`'s `svelte-ts` template. Nothing
is rendered on a server or at build time: every page reads Localess in the browser, with a **Public** token, through `@localess/svelte`.
TailwindCSS for styling. For SvelteKit's own SPA mode, see [`playgrounds/svelte-kit-spa`](../svelte-kit-spa/README.md).

## What this demonstrates

- Rendering set up by `@localess/svelte/vite`'s `localess()` in `vite.config.ts`, which takes no token: `src/main.ts` imports
  `virtual:localess`, the `defineLocaless()` call it generates, with the components and `enableSync` for the Visual Editor's live edits
- The client that fetches, in `src/localess.ts`, with a **Public** token, which is in the bundle every visitor downloads
- Components registered from a folder, with the plugin's `componentsDir`: `Page.svelte` serves the schema `Page`, and `components` maps the
  schemas that share a file (`fieldsplain` and `fieldsi18n` to `Fields.svelte`, …). `src/env.d.ts` gives `virtual:localess` its type
- Fetching in the browser in `src/pages/ContentPage.svelte`: `{#await}` renders the document, the missing page for a `LocalessApiError` with
  `status === 404` (`data-e2e="not-found"`), or a message that Localess is down for anything else (`data-e2e="error"`), which a browser-only
  app has no server to answer for
- A router of its own, in `src/router.svelte.ts`, since Svelte has none: the path as `$state`, and one `click` handler on the document that
  opens the site's links without a full page load, those in a rich text included. Replace it with a router if you need nested routes or
  loaders
- **Translations** for the header: `src/App.svelte` reads `getTranslations()` for the URL's locale in the browser, and names each locale
  from the `locale.<id>` keys (`localeName()` in `src/utils/locales.ts`), falling back to the built-in names when they cannot load
- **Every page is under a locale**, `/<locale>/<slug>`: `/` goes to `SPACE_DEFAULT_LOCALE` in `src/router.svelte.ts`, a path outside every
  locale is the missing page, and content links keep the page's locale (`localeHref()` in `src/utils/route.ts`)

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

Replace `origin` and `spaceId` in `vite.config.ts` and `src/localess.ts`, and `token` in the second, with your own, and keep the token a
**Public** one. Then set `SPACE_DEFAULT_LOCALE` in `src/utils/locales.ts` to your space's default locale, and add the translation keys the
header reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                           | Shows                                                                                                                                                                                                                                                                                          |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.ts`                  | `virtual:localess`, imported before the app mounts                                                                                                                                                                                                                                             |
| `src/localess.ts`              | The client that fetches, with a Public token                                                                                                                                                                                                                                                   |
| `vite.config.ts`               | `localess()` from `@localess/svelte/vite`: the space, the components' folder and live editing                                                                                                                                                                                                  |
| `src/router.svelte.ts`         | `/` to the default locale, and links and the back button without a full page load                                                                                                                                                                                                              |
| `src/pages/ContentPage.svelte` | Fetching in the browser, the missing page and the error message                                                                                                                                                                                                                                |
| `src/App.svelte`               | Translations for the header, read in the browser, and the active-locale nav                                                                                                                                                                                                                    |
| `src/components/localess/`     | The schema components                                                                                                                                                                                                                                                                          |
| `src/components/rich-text/`    | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each |

## Learn more

- [Localess Svelte docs: plain Svelte with Vite](https://github.com/localess/localess-js/blob/main/packages/svelte/docs/vite.md)
- [Svelte docs](https://svelte.dev/docs/svelte)
