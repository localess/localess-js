# Build and lint the playgrounds in CI

**Status:** Backlog (not started) · **Spans:** SDK (this repo) only, so it has no platform F-number
**Recorded:** 2026-12-17, after the Vite 8.4 update broke the Nuxt playground unnoticed.

## Problem

CI builds and tests the packages, but no playground. A playground is the only place in this repo where a
package is built the way a user's app builds it, with the real framework around it.

The update from Vite 8.2.2 to 8.4.4 passed lint, every package's build and tests, and the pack smoke
test, while `playgrounds/nuxt` no longer built: Nuxt 4.5.2 can't build with Vite 8.4
([nuxt/nuxt#37335](https://github.com/nuxt/nuxt/issues/37335), fixed in Nuxt 4.7.0). It was found only
by building the playground by hand.

Linting has the same gap: `npm run lint` covers `packages/*/src` only. The lint script of both Next
playgrounds had been broken since Next 16 removed `next lint`, and both TanStack playgrounds had lint
errors. All four were fixed on 2026-12-17, also by hand.

## Proposal

After "Build all packages", build the playgrounds that need no Localess instance at build time:

`next`, `react-router`, `tanstack-start`, `nuxt`, `astro`, `svelte-kit`, `analog`, `angular-ssr`

All eight built on 2026-12-17 on a machine that could not reach `demo.localess.org`.

- Add a root script, e.g. `build:playgrounds`, so the same check runs locally.
- Run it in `build.yml` (pull requests). `publish.yml` repeats the same steps for pushes to `main` and
  `dev`, so decide whether a broken playground should also stop a release.
- Measure the added time first. If it is too long, run it as a separate job, one matrix entry per
  playground, which also shows which one broke.

Also lint the four playgrounds that have a `lint` script: `next`, `next-static`, `tanstack-start`,
`tanstack-start-static`. Linting needs no Localess instance, so the static ones are included.

- Add a root script, e.g. `lint:playgrounds`, that runs each playground's own `lint` script. They can't
  share the root's ESLint run: each has its own config, and the Next ones stay on ESLint 9 until the
  plugins of `eslint-config-next` support 10.
- The other playgrounds have no ESLint setup. Adding one is a separate decision.

## Out of scope

- **Building the static playgrounds:** `next-static`, `react-router-static`, `tanstack-start-static`,
  `astro-static`, `analog-static`, `angular-static`. They fetch content from `demo.localess.org` while
  building, so CI would fail whenever that server is down. They need a mock server or recorded
  responses first.
- `playgrounds/schema`, which has no build script.
- Running the built apps or testing them in a browser.
