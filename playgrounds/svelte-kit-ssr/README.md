# Localess + SvelteKit (SSR)

[SvelteKit](https://svelte.dev/docs/kit) rendering [Localess](https://github.com/localess/localess) content through `@localess/svelte`.
TailwindCSS for styling.

## What this demonstrates

- Server-side fetching with `localessClient` (re-exported from `@localess/svelte` — `@localess/client` is never imported directly) in a
  `+page.server.ts` `load()` function (`src/routes/[...slug]/+page.server.ts`), using one server client with a Preview token in
  `src/lib/server/localess.ts` — SvelteKit guarantees `.server.ts` files never reach the client bundle
- `defineLocaless()` called once in the root `src/routes/+layout.svelte`, with the schema components and Visual Editor live sync. It takes
  no token, so none is in what the browser loads
- `<LocalessDocument>` picking up live `input`/`change` events automatically once `enableSync` is on
- A catch-all route (`src/routes/[...slug]/+page.server.ts`) resolving any CMS slug, returning SvelteKit's built-in 404
  (`src/routes/+error.svelte`) when the content doesn't exist
- An active-locale nav link indicator and light/dark theme toggle (`src/lib/ThemeToggle.svelte`) in the root layout — UX patterns built on
  the SDK, not part of its API. The toggle defers reading `localStorage`/`prefers-color-scheme` to a post-mount `$effect`, since `window`
  isn't available during SSR
- **Translations** for interface text: `src/routes/+layout.server.ts` fetches `getTranslations()` for the URL's locale with the server's
  client (`src/lib/server/localess.ts`, shared with `+page.server.ts`), and `+layout.svelte` names each locale in the nav from the
  `locale.<id>` keys (`localeName()` in `src/lib/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with `redirect()` in
  `src/routes/[...slug]/+page.server.ts`, a path outside every locale is a 404, and content links keep the page's locale (`localeHref()` in
  `src/lib/route.ts` prefixes what `findLink` returns); a link whose target is `_self` gets no `target` attribute, since SvelteKit leaves
  any link with one to the browser

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)). In CI, `npm run test:playgrounds` builds it, starts its server
and checks every page it answers.

```bash
npm install
npm run dev
```

Open the local URL printed in the terminal (`https://localhost:5173` by default — self-signed cert, via `@vitejs/plugin-basic-ssl`).

## Preview deployment

Editors need to see drafts, visitors must not. So a real site is deployed twice: the public site, and a preview deployment that editors open
in the Visual Editor. This playground reads `LOCALESS_PREVIEW` when its server starts, so one build can serve as either:

```bash
npm run build
LOCALESS_PREVIEW=true npm run preview
```

`src/lib/server/localess.ts` then reads drafts (`version: 'draft'`) and keeps no cache, so a reload shows what was just saved. With the
mock, Home's title ends in "(draft)", and `/en/blog/upcoming`, which was never published, is a page instead of a 404. Drafts need a Preview
token. This playground uses one for both; a real public site can use a Public token. The variable is declared in `src/env.ts`, as SvelteKit
3 asks.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `src/lib/localess-options.ts`, and `token` in `src/lib/server/localess.ts`, pre-filled with the mock
Localess API's values, with your own. The root layout reads the first file only: it runs in the browser too, so it takes no token.

Then set `SPACE_DEFAULT_LOCALE` in `src/lib/locales.ts` to your space's default locale, and add the translation keys the nav reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                   | Shows                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/server/localess.ts`           | The client that fetches, with the token                                                                                                                                                                                                                                                                                                 |
| `src/lib/localess-options.ts`          | The space, for that client and for `defineLocaless()` in the root layout                                                                                                                                                                                                                                                                |
| `src/routes/+layout.server.ts`         | Translations for the nav, by the URL's locale                                                                                                                                                                                                                                                                                           |
| `src/routes/[...slug]/+page.server.ts` | Server-side fetch, locale/slug resolution, 404 handling                                                                                                                                                                                                                                                                                 |
| `src/routes/+layout.svelte`            | `defineLocaless()`, which takes no token, component registration, active-locale nav + theme toggle                                                                                                                                                                                                                                      |
| `src/routes/[...slug]/+page.svelte`    | `<LocalessDocument>` for live-synced rendering                                                                                                                                                                                                                                                                                          |
| `src/lib/route.ts`                     | `resolveLocaleAndSlug`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                                                                                 |
| `src/lib/components/localess/`         | The schema components: `Page` and `Button`, and for the mock's field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`) `Fields`, `Card`, `Level`, `Target` and `Edgecases`, registered for their schemas in `+layout.svelte`. `Fields.svelte` builds the asset URL with `resolveAsset()` |
| `vite.config.ts`                       | `sveltekit()` with `adapter-auto`: SvelteKit 3 reads its options there, not from `svelte.config.js`                                                                                                                                                                                                                                     |
| `package.json`                         | `imports` declares SvelteKit 3's `#lib` alias                                                                                                                                                                                                                                                                                           |
| `src/lib/components/rich-text/`        | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each                                          |

## Learn more

- [Localess Svelte docs: SSR](https://github.com/localess/localess-js/blob/main/packages/svelte/docs/sveltekit.md#ssr-pages-rendered-on-a-server)
- [SvelteKit docs](https://svelte.dev/docs/kit)
