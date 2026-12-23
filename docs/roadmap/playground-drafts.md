# Check drafts (`version: 'draft'`) in the SSR playgrounds

**Status:** Backlog (not started) · **Spans:** SDK (this repo) only, so it has no platform F-number **Recorded:** 2026-12-21, from the
review of what the e2e mock covers.

## Problem

The mock serves drafts to a Preview token (`version=draft`), and `e2e/client.test.mts` reads them with `@localess/client`. No playground
reads them: every one builds and serves published content, and `npm run test:playgrounds` only checks that no draft text appears. So no
framework package's draft path runs end to end: a framework's option that forwards `version`, a Preview token on its server, or the token
staying out of the browser while drafts are read.

## How the packages show drafts

Every package's docs describe one model: a separate **preview deployment** for the editors, with a Preview token on the server,
`version: 'draft'`, `cacheTTL: false` and `enableSync` on, chosen by a variable of the app's own when it is built or started (the React docs
use `process.env.LOCALESS_PREVIEW === 'true'`). Nothing chooses drafts per request, which would open drafts to anyone on the public site.
Static sites never show drafts, which would end up in public HTML.

## Proposal

The same SSR playground, built and started a second time in preview mode.

| Playground                               | Server token today        | Preview mode                                                                                                                                                                                 |
| ---------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next-ssr`                               | Preview, server-only      | Switch `version`, `cacheTTL`, `enableSync`                                                                                                                                                   |
| `nuxt-ssr`                               | Preview (`serverToken`)   | The same, through the module options                                                                                                                                                         |
| `svelte-kit-ssr`                         | Preview, in `$lib/server` | The same, on its server client                                                                                                                                                               |
| `astro-ssr`                              | Preview, server-only      | The same, in the integration options                                                                                                                                                         |
| `angular-ssr`                            | Public                    | A second `provideLocaless()` in `app.config.server.ts` with the Preview token and `version: 'draft'` (`packages/angular/docs/rendering-modes.md`); the browser config keeps the Public token |
| `analog-ssr`                             | Public                    | The same, in its server config                                                                                                                                                               |
| `react-router-ssr`, `tanstack-start-ssr` | Public                    | Blocked: the `localess()` Vite plugin ships its token to the browser ([browser-token-split.md](browser-token-split.md))                                                                      |

1. **The switch.** The playgrounds read `LOCALESS_PREVIEW === 'true'` and set `version: 'draft'`, `cacheTTL: false` and `enableSync: true`.
   The harness strips every `LOCALESS_*` variable on purpose, and passes this one alone, to the preview run alone.
2. **The harness.** A playground marked `preview` is built, started and checked in preview mode first, then built and checked as today, so
   the published build is what stays on disk and `--no-build` keeps checking published output.
3. **The draft checks**, from the fixtures' `draft` side as the published checks read the `published` one:
   - Home shows its draft title (`… (draft)`) in all six locales;
   - `blog/hello-world` and `blog/archive/first-post` show their draft titles, with the mock's locale fallback;
   - `blog/upcoming`, never published, answers `200` with its draft rather than `404`;
   - the edge cases: the link to `targets/draft-only` is `/<locale>/targets/draft-only` rather than `/<locale>/not-found`, and its reference
     resolves to its title; a deleted target still resolves to nothing;
   - the mock answers no draft read with `403`, which would mean a Public token reached it;
   - no file a browser loads and no server answer contains `prv_E2ePreviewToken00000000000000000000000`: preview mode is where a Preview
     token is in use.
4. **Docs:** a "Preview deployment" section in each of the six READMEs (`LOCALESS_PREVIEW=true npm run build`, then start), `e2e/README.md`,
   and [playground-builds-in-ci.md](playground-builds-in-ci.md).

Six more builds and servers: about 20 to 30 seconds more for a full run.

## Open questions

- **The variable's name.** `LOCALESS_PREVIEW` matches the React docs, but needs an exception in the harness, which strips `LOCALESS_*` so a
  developer's real credentials never reach a build. A name outside the prefix needs none, and no longer matches the docs.
- **React Router and TanStack Start.** Leave them out until the setup is split from the client; add a server-only `localessClient` with the
  Preview token to their loaders now, a pattern the React docs do not recommend; or do the token split first and cover all eight together.

## Out of scope

- Client-side navigation in an Angular preview deployment, which fetches in the browser with the Public token and so shows published
  content: how the package works today, and only a browser would see it.
- Live edits through the sync script: preview mode turns `enableSync` on, but no editor event is fired without a browser.
