# Check drafts (`version: 'draft'`) in the SSR playgrounds

**Status:** In progress: React, Svelte and Nuxt are done · **Spans:** SDK (this repo) only, so it has no platform F-number **Recorded:**
2026-12-21, from the review of what the e2e mock covers.

## Problem

The mock serves drafts to a Preview token (`version=draft`), and `e2e/client.test.mts` reads them with `@localess/client`. Before this, no
playground read them: every one built and served published content, and `npm run test:playgrounds` only checked that no draft text appeared.
So no framework package's draft path ran end to end, which is still so for Astro and Angular: a framework's option that forwards `version`,
a Preview token on its server, or the token staying out of the browser while drafts are read.

## How the packages show drafts

Every package's docs describe one model: a separate **preview deployment** for the editors, with a Preview token on the server,
`version: 'draft'`, `cacheTTL: false` and `enableSync` on, chosen by a variable of the app's own when it is built or started (the React docs
use `process.env.LOCALESS_PREVIEW === 'true'`). Nothing chooses drafts per request, which would open drafts to anyone on the public site.
Static sites never show drafts, which would end up in public HTML.

## Proposal

The same SSR playground, started a second time in preview mode. The React and SvelteKit playgrounds read their settings when the server
starts, so one build serves both. Nuxt's module options are runtime config, which variables replace when the server starts, so its one build
serves both too. Where a framework writes its settings into the build (Astro), it needs a second build.

| Playground                                           | Server token today           | Preview mode                                                                                                                                                                                 |
| ---------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next-ssr`, `react-router-ssr`, `tanstack-start-ssr` | Preview, server-only         | **Done:** switch `version` and `cacheTTL` where the client is created                                                                                                                        |
| `nuxt-ssr`                                           | Preview (`serverToken`)      | **Done:** the server starts with `NUXT_LOCALESS_VERSION=draft` and `NUXT_LOCALESS_CACHE_TTL=false`, with no code in the playground                                                           |
| `svelte-kit-ssr`                                     | Preview, in `src/lib/server` | **Done:** the same, with the variable declared in `src/env.ts`, as SvelteKit 3 asks                                                                                                          |
| `astro-ssr`                                          | Preview, server-only         | The same, in the integration options                                                                                                                                                         |
| `angular-ssr`                                        | Public                       | A second `provideLocaless()` in `app.config.server.ts` with the Preview token and `version: 'draft'` (`packages/angular/docs/rendering-modes.md`); the browser config keeps the Public token |
| `analog-ssr`                                         | Public                       | The same, in its server config                                                                                                                                                               |

1. **The switch.** The playgrounds read `LOCALESS_PREVIEW === 'true'` and set `version: 'draft'`, `cacheTTL: false` and `enableSync: true`.
   The harness strips every `LOCALESS_*` variable on purpose, and passes this one alone, to the preview run alone.
2. **The harness.** A playground marked `preview` is checked as today, then its server is started again with the variable. One that needs a
   build of its own is built in preview mode first, so the published build is what stays on disk and `--no-build` keeps checking published
   output.
3. **The draft checks**, from the fixtures' `draft` side as the published checks read the `published` one:
   - Home shows its draft title (`… (draft)`) in all six locales;
   - `blog/hello-world` and `blog/archive/first-post` show their draft titles, with the mock's locale fallback;
   - `blog/upcoming`, never published, answers `200` with its draft rather than `404`;
   - the edge cases: the link to `targets/draft-only` is `/<locale>/targets/draft-only` rather than `/<locale>/not-found`, and its reference
     resolves to its title; a deleted target still resolves to nothing;
   - every read asks for `version=draft`, none is answered with `403`, which would mean a Public token reached it, and a page asked for
     again is read again;
   - no file a browser loads and no server answer contains `prv_E2ePreviewToken00000000000000000000000`: preview mode is where a Preview
     token is in use.
4. **Docs:** a "Preview deployment" section in each README, `e2e/README.md`, and [playground-builds-in-ci.md](playground-builds-in-ci.md).

Each of these five servers takes about a second.

## Decided

- **The variable is `LOCALESS_PREVIEW`**, as in the React docs, except in Nuxt, which has names of its own for its runtime config. The
  harness strips every other `LOCALESS_*` variable, and Nuxt's `NUXT_LOCALESS_*`, so a developer's real credentials never reach a build.
- **`enableSync` stays on in both modes** in the playgrounds, unlike a real site: the browser tests check live editing on the published
  build.

## Left

`astro-ssr`, `angular-ssr` and `analog-ssr`, each when its package is reviewed.

## Out of scope

- Client-side navigation in an Angular preview deployment, which fetches in the browser with the Public token and so shows published
  content: how the package works today, and only a browser would see it.
- Live edits through the sync script: preview mode turns `enableSync` on, but no editor event is fired without a browser.
