# Localess + SvelteKit (Static)

The prerendered counterpart to the `svelte-kit-ssr` playground: [`@sveltejs/adapter-static`](https://svelte.dev/docs/kit/adapter-static)
fetches the content and renders every page at build time, with the same `@localess/svelte` components as the SSR variant. TailwindCSS for
styling.

## What this demonstrates

- Build-time fetching with `localessClient` (re-exported from `@localess/svelte` — `@localess/client` is never imported directly) in
  `src/routes/[...slug]/+page.server.ts`, using one server client with a Preview token in `src/lib/server/localess.ts`. It is read only
  while prerendering, and a `.server.ts` file never reaches the client bundle
- `export const prerender = true` in `src/routes/+layout.ts`, and an `entries()` function in `+page.server.ts` that lists every locale/slug
  pair from `client.getLinks({ kind: 'document' })`, the root of each locale included
- `prerender: { crawl: false }` in the `sveltekit()` plugin options in `vite.config.ts`: only the pages `entries()` lists are built. The
  mock's edge-case documents link to pages that do not exist, which the crawler would fail on
- Rendering set up by `@localess/svelte/vite`'s `localess()` in `vite.config.ts`: the root `src/routes/+layout.svelte` imports
  `virtual:localess`, the `defineLocaless()` call it generates. It takes no token, so none is in what the browser loads; with `enableSync`,
  `<LocalessDocument>` picks up the Visual Editor's live `input`/`change` events after the page hydrates
- Components registered from a folder, with the plugin's `componentsDir`: `Page.svelte` serves the schema `Page`, and `components` maps the
  schemas that share a file (`fieldsplain` and `fieldsi18n` to `Fields.svelte`, …). `src/app.d.ts` gives `virtual:localess` its type. The
  `svelte-kit-ssr` playground calls `defineLocaless()` by hand instead
- An active-locale nav link indicator and light/dark theme toggle (`src/lib/ThemeToggle.svelte`) in the root layout — UX patterns built on
  the SDK, not part of its API
- **Translations** for interface text: `src/routes/+layout.server.ts` fetches `getTranslations()` for the URL's locale at build time with
  the server's client (`src/lib/server/localess.ts`, shared with `+page.server.ts`), and `+layout.svelte` names each locale in the nav from
  the `locale.<id>` keys (`localeName()` in `src/lib/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with `redirect()` in
  `src/routes/[...slug]/+page.server.ts`, prerendered as a meta refresh, a path outside every locale is a 404, and content links keep the
  page's locale (`localeHref()` in `src/lib/route.ts` prefixes what `findLink` returns); a link whose target is `_self` gets no `target`
  attribute, since SvelteKit leaves any link with one to the browser

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Run `npm run build` to prerender the site into `build/`, and `npm run preview` to serve it.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `vite.config.ts` and `src/lib/server/localess.ts`, and `token` in the second, pre-filled with the mock
Localess API's values, with your own. The Vite plugin takes no token: what it generates runs in the browser too.

With `LOCALESS_PREVIEW=true` the build prerenders drafts: for a static site only editors can open, since the drafts are in its HTML.

Then set `SPACE_DEFAULT_LOCALE` in `src/lib/locales.ts` to your space's default locale, and add the translation keys the nav reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                   | Shows                                                                                                                                                                                                                                                                                          |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/server/localess.ts`           | The client that fetches, with the token                                                                                                                                                                                                                                                        |
| `src/routes/+layout.server.ts`         | Translations for the nav, by the URL's locale                                                                                                                                                                                                                                                  |
| `src/routes/[...slug]/+page.server.ts` | Build-time fetch, `entries()` listing every page, locale/slug resolution, 404 handling                                                                                                                                                                                                         |
| `src/routes/+layout.ts`                | `prerender = true` for every page                                                                                                                                                                                                                                                              |
| `src/lib/route.ts`                     | `resolveLocaleAndSlug`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                                        |
| `src/routes/+layout.svelte`            | `virtual:localess`, active-locale nav + theme toggle                                                                                                                                                                                                                                           |
| `src/routes/[...slug]/+page.svelte`    | `<LocalessDocument>` for live-synced rendering                                                                                                                                                                                                                                                 |
| `vite.config.ts`                       | `localess()`: the space, the components' folder and live editing; `sveltekit()` with `adapter-static` writing to `build/`, `strict`, no crawling                                                                                                                                               |
| `src/lib/components/localess/`         | The same schema components as `svelte-kit-ssr`, and `TeaserCard`, registered by their file names                                                                                                                                                                                               |
| `package.json`                         | `imports` declares SvelteKit 3's `#lib` alias                                                                                                                                                                                                                                                  |
| `src/lib/components/rich-text/`        | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each |

## Learn more

- [Localess Svelte docs: SSG](https://github.com/localess/localess-js/blob/main/packages/svelte/docs/sveltekit.md#ssg-prerendered-pages)
- [SvelteKit docs](https://svelte.dev/docs/kit)
