# Localess + SvelteKit (SPA)

The browser-only counterpart to the `svelte-kit-ssr` and `svelte-kit-ssg` playgrounds: SvelteKit's
[SPA mode](https://svelte.dev/docs/kit/single-page-apps), with the same `@localess/svelte` components. Nothing is rendered on a server or at
build time: every page reads Localess in the browser, with a **Public** token. TailwindCSS for styling.

## What this demonstrates

- `export const ssr = false` in `src/routes/+layout.ts`, and `@sveltejs/adapter-static` with `fallback: '200.html'` in the `sveltekit()`
  plugin options in `vite.config.ts`: the build has no page, only `200.html`, which the host answers every path with. SvelteKit advises
  against naming it `index.html`
- Rendering set up by `@localess/svelte/vite`'s `localess()` in `vite.config.ts`, with the components of `src/lib/components/localess`: the
  root `src/routes/+layout.svelte` imports `virtual:localess`, the `defineLocaless()` call it generates; with `enableSync`,
  `<LocalessDocument>` applies the Visual Editor's live edits
- Fetching in the browser in `src/routes/[...slug]/+page.svelte`, with the client of `src/lib/localess.ts` and its **Public** token, which
  is in the bundle every visitor downloads. `{#await}` renders the document, the missing page for a `LocalessApiError` with `status === 404`
  (`data-e2e="not-found"`), or a message that Localess is down for anything else (`data-e2e="error"`)
- `src/routes/[...slug]/+page.ts`, a universal `load` that runs in the browser: `/` redirects to `SPACE_DEFAULT_LOCALE`, and a path outside
  every locale is a `404`, which `src/routes/+error.svelte` shows
- **Translations** for the nav: the layout reads `getTranslations()` for the URL's locale in the browser, and names each locale from the
  `locale.<id>` keys (`localeName()` in `src/lib/locales.ts`), falling back to the built-in names when they cannot load
- No `src/lib/server/` and no Preview token: an SPA has no server-only code

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground points at it
(`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Run `npm run build` to build the app into `build/`, and `npm run preview` to serve it. A host must answer every path with `200.html`.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `vite.config.ts` and `src/lib/localess.ts`, and `token` in the second, with your own, and keep the token a
**Public** one. Then set `SPACE_DEFAULT_LOCALE` in `src/lib/locales.ts` to your space's default locale, and add the translation keys the nav
reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                | Shows                                                                                                                                                                                                                                                                                          |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vite.config.ts`                    | `localess()`: the space, the components' folder and live editing; `adapter-static` with the `200.html` fallback                                                                                                                                                                                |
| `src/lib/localess.ts`               | The client that fetches, with a Public token                                                                                                                                                                                                                                                   |
| `src/routes/+layout.ts`             | `ssr = false` for every page                                                                                                                                                                                                                                                                   |
| `src/routes/+layout.svelte`         | `virtual:localess`, translations read in the browser                                                                                                                                                                                                                                           |
| `src/routes/[...slug]/+page.ts`     | The redirect to the default locale, and the `404` for a path outside every locale                                                                                                                                                                                                              |
| `src/routes/[...slug]/+page.svelte` | Fetching in the browser, the missing page and the error message                                                                                                                                                                                                                                |
| `src/routes/+error.svelte`          | The `404` page                                                                                                                                                                                                                                                                                 |
| `package.json`                      | `imports` declares SvelteKit 3's `#lib` alias for `src/lib`                                                                                                                                                                                                                                    |
| `src/lib/components/rich-text/`     | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each |

## Learn more

- [Localess Svelte docs: SPA](https://github.com/localess/localess-js/blob/main/packages/svelte/docs/sveltekit.md#spa-rendered-in-the-browser)
- [SvelteKit docs](https://svelte.dev/docs/kit)
