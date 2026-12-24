# Build and lint the playgrounds in CI

**Status:** Done 2026-12-21 — builds, SSR servers, browser tests, type-checking and the existing lint scripts; ESLint for the other thirteen
playgrounds is a separate decision · **Spans:** SDK (this repo) only, so it has no platform F-number **Recorded:** 2026-12-17, after the
Vite 8.4 update broke the Nuxt playground unnoticed.

## Problem

CI builds and tests the packages, but no playground. A playground is the only place in this repo where a package is built the way a user's
app builds it, with the real framework around it.

The update from Vite 8.2.2 to 8.4.4 passed lint, every package's build and tests, and the pack smoke test, while `playgrounds/nuxt-ssr` no
longer built: Nuxt 4.5.2 can't build with Vite 8.4 ([nuxt/nuxt#37335](https://github.com/nuxt/nuxt/issues/37335), fixed in Nuxt 4.7.0). It
was found only by building the playground by hand.

Linting has the same gap: `npm run lint` covers `packages/*/src` only. The lint script of both Next playgrounds had been broken since Next
16 removed `next lint`, and both TanStack playgrounds had lint errors. All four were fixed on 2026-12-17, also by hand.

## Done: building the playgrounds

`npm run test:playgrounds` ([`e2e/build-playgrounds.mts`](../../e2e/README.md#building-the-playgrounds)) starts the mock Localess API and
builds all twenty-six playgrounds against it, after the e2e tests in `build.yml` (pull requests) and in both jobs of `publish.yml` (pushes
to `main` and `dev`), so a broken playground also stops a release:

`next-ssr`, `next-ssg`, `react-router-ssr`, `react-router-ssg`, `tanstack-start-ssr`, `tanstack-start-ssg`, `nuxt-ssr`, `nuxt-ssg`,
`astro-ssr`, `astro-ssg`, `svelte-kit-ssr`, `svelte-kit-ssg`, `analog-ssr`, `analog-ssg`, `angular-ssr`, `angular-ssg`, and the browser-only
`vue-spa`, `nuxt-spa`, `svelte-kit-spa`, `svelte-spa`, `react-spa`, `next-spa`, `react-router-spa`, `tanstack-start-spa`, `angular-spa`,
`analog-spa`, whose builds must read nothing from Localess

Every playground's config points at the mock (`http://127.0.0.1:4400`, space `e2e-space`), so no build needs a real space, a token or
network access. It checks the output, not only the exit code:

- the mock answered no request with `401`, `403` or a `5xx`;
- no file a browser can load holds `prv_E2ePreviewToken00000000000000000000000`, which the server-only configs use;
- each static playground prerendered Home and both blog posts in six locales, with the fixtures' text and `data-ll-id`, and no draft
  content;
- every page is under a locale: `/` is a meta refresh to the default locale, no page is prerendered without one, and content links carry the
  page's locale;
- on every page checked, the header names each locale in the page's locale, from the translations its layout fetched;
- each static playground rendered the blocks of the `components` page: `teaser-card` by the `TeaserCard` file of a `componentsDir`, a schema
  with no component by the package's message or fallback, and the Nuxt cases (`.client.vue`, `.server.vue`, a `RichText.vue` next to the
  SDK's `<LocalessRichText>`);
- each static playground rendered the field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, the targets)
  in every locale, and what its components mark with `data-e2e` matches the fixtures: every field kind, resolved links, references and
  assets, the locale passed to nested blocks, five nested levels, and the platform's rules for links and references that resolve to nothing.

- each SSR playground, started with its own server after its build, answered every one of those pages with `200` and the same content, `/`
  with a redirect to the default locale, and a path without a locale, an unknown slug and an unpublished document with `404`, with no
  Preview token in any answer.

- the three React SSR servers and SvelteKit's, started again as a preview deployment (`LOCALESS_PREVIEW=true`), show every page's draft,
  with no token in any answer ([playground-drafts.md](playground-drafts.md)).

- while Localess fails (the mock's faults): each SSR server answers a `5xx` for a page Localess cannot serve, after the client's retries,
  and `200` once it is back, and retries a single `503`; each static build fails during an outage (`--faults`, which CI passes).

The first twenty took about 90 seconds locally with warm caches, faults and type checks included.

Serving them found four bugs no build showed: `angular-ssr` answered `400` to every request (no `allowedHosts`), then `404` to every page
(its server routes prerendered, and nothing was prerendered); `angular-ssr` and `analog-ssr` answered `200` for a missing page; and
`@localess/angular` held every server-rendered page about 3 seconds, the timer Node's `fetch` leaves in the Angular zone. The faults found
three more: during an outage `angular-ssr` answered `404` (a navigation error makes Angular's SSR engine hand the request on, and Express
answers `404`), `analog-ssr` answered `200` with an empty page, and `analog-ssg` built and published the site without the page (Nitro only
logs a page it cannot prerender unless `prerender.failOnError` is set).

## Done: the playgrounds in a browser

`npm run test:browser` ([`e2e/browser/`](../../e2e/README.md#in-a-browser)) opens all of them in Chromium with Playwright, after
`test:playgrounds` in the same three CI jobs, each served the way it is deployed. It checks hydration without a second read of Localess,
images, client-side navigation through each framework's router, switching locale from the header, Localess failing in the browser, and the
Visual Editor in an iframe, running the platform's own sync script against an editor stand-in that answers its handshake (the outlines,
hover and click selection, the editor's highlights, the block toolbar, live edits, edits sent before a client-side navigation, save and
publish), with no request carrying the Preview token. The browser-only apps are checked page by page there, as the harness checks the
others' HTML, with their missing page and their message for an outage. The first twenty took about 20 seconds locally. CI installs
Chromium's headless shell on each run, as Playwright advises over caching it, and uploads the traces of a failed run.

It found these bugs and gaps:

- `@localess/react`'s client-side `LocalessDocument` kept the first document it was given, so after a client-side navigation React Router
  and TanStack Start showed the old page under the new URL.
- `tanstack-start-ssg`, once its links went through the router, called its server functions in the browser, which a static host cannot
  answer; they are static server functions now (`staticFunctionMiddleware`).
- `@localess/astro`'s `livePreview` undid the live edits of one document when another was edited, since each request carried only one
  document's draft.
- In the four Angular playgrounds, a link followed while Localess was unreachable in the browser did nothing visible; it now loads the page
  in full.
- The header's locale links loaded each page in full in every playground; they go through the framework's router now. Doing so showed that
  `react-router-ssr` read the locale from the request's URL, which for a data request is `/fr.data`, so the header kept the previous
  locale's names (it reads `params["*"]` now); that `react-router-ssg` and both TanStack Start playgrounds kept the root's translations
  across the switch (`shouldRevalidate`, `shouldReload: true`); and that the four Angular headers threw when the browser could not load the
  new locale's translations (they fall back to the English names built into the playground now).
- `@localess/react/rsc`'s `LiveEditListener` heard only the edits sent after it mounted, so in `next-ssr` a page reached by client-side
  navigation showed its published content until the next edit; the listeners share one sync controller now, which replays the latest edit.
- `react-spa` showed nothing for a missing page or during an outage: `@localess/react`'s `useLocaless` returns `undefined` while loading and
  after any failure. `useLocalessContent` returns a `status` (`loading`, `ready`, `not-found`, `error`) now. `useLocaless` also kept the
  previous slug's document until the next one arrived, or for good if it failed; it returns `undefined` while the new slug loads now.

Still open:

- If it gets too slow in CI, run it as a separate job, one matrix entry per playground (`--only`), which also shows which one broke.

## Done: type-checking the playgrounds

Ten of the sixteen builds then never checked types: React Router, TanStack Start, SvelteKit, Nuxt and Astro strip them and build anyway. So
a change to a package's `.d.ts` that breaks an app using it would still build, serve and pass in the browser. `test:playgrounds` now runs
each of those ten playgrounds' `typecheck` script before its build, with the checker its framework documents: `react-router typegen && tsc`,
`tsc --noEmit` (TanStack Start), `nuxt typecheck` (`vue-tsc` and `typescript` added to both Nuxt playgrounds),
`svelte-kit sync && svelte-check` (`svelte-check` added) and `astro check` (`@astrojs/check` added). `next build`, `ng build` and Analog's
Vite plugin already fail on a type or template error, so those six playgrounds are marked `typesCheckedByBuild` instead. Each checker, and
each of those builds, was shown to fail on a planted error, in a script, a template or both. Together the checks add about 15 seconds.

Analog 3 no longer checks types in its build: since 2026-12-24 its playgrounds have a `typecheck` script too, `ngc --noEmit`.

All passed at once. Checking Analog with `tsc` on the way showed that TypeScript 6 rejects the `baseUrl` and `downlevelIteration` of its
`tsconfig.json` as deprecated, as an editor would report too (its build ignores them); both are removed.

## Done: linting the playgrounds that have a lint setup

`test:playgrounds` also runs the lint scripts of the playgrounds whose framework template ships one, listed as `lint` in `playgrounds.mts`:
`lint` (ESLint) in those of Next.js, TanStack Start and Vite (`react-spa`, `vue-spa`), and TanStack Start's `check` (`prettier --check .`).
They can't share the root's ESLint run: each has its own config, and the Next ones need the `overrides` in the root `package.json`: three
plugins of `eslint-config-next` work with ESLint 10 but do not declare it. A lint failure fails the playground, but its build and other
checks still run.

ESLint passed at once (one `<img>` warning in each Next.js playground, where the mock's asset URLs are rendered on purpose). Prettier did
not: 24 and 26 files differed from the template's Prettier config. They were reformatted once, quotes and semicolons only. Both
`.prettierignore` files now leave out the generated `src/routeTree.gen.ts`, which TanStack Router rewrites on every build and asks to keep
out of formatters, and `src/shared/models/localess.d.ts`, which `localess types generate` writes.

Still open: the other thirteen playgrounds have no linter, since their templates ship none. Adding one (`@nuxt/eslint`,
`eslint-plugin-svelte`, `eslint-plugin-astro`, `angular-eslint`, `typescript-eslint` for React Router) is a separate decision: it would
check the playgrounds' own style, where type-checking already catches what breaks an app using the packages.

## Out of scope

- `playgrounds/schema`, which has no build script.
