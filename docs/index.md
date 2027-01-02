# Localess JS SDK — Project Reference

This monorepo contains the official JavaScript/TypeScript SDKs for the Localess headless CMS.

## Packages

| Package                  | Purpose                                                                                                                                          | Depends on                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `@localess/model`        | Shared domain-model types and pure helpers over them (`findLink`, `findReference`, `findAsset`), zero dependencies of any kind                   | —                                                                                     |
| `@localess/richtext`     | Framework-neutral rich text model, HTML renderer, and HTML and Markdown parsers, zero external dependencies                                      | `@localess/model`                                                                     |
| `@localess/schema`       | Programmatic schema definitions with TypeScript content type inference, zero external dependencies                                               | `@localess/model`                                                                     |
| `@localess/live-preview` | Framework-neutral Visual Editor bridge (sync script loading, `data-ll-*` attributes, editor events, sync controller), zero external dependencies | `@localess/model`                                                                     |
| `@localess/client`       | Core SDK                                                                                                                                         | `@localess/model`, `@localess/live-preview` (deprecated re-exports only — ADR 013)    |
| `@localess/react`        | React integration: components, rich text, Visual Editor sync, Vite plugin                                                                        | `@localess/client`, `@localess/model`, `@localess/richtext`, `@localess/live-preview` |
| `@localess/angular`      | Angular integration: components, directives, pipes, Visual Editor sync                                                                           | `@localess/client`, `@localess/model`, `@localess/richtext`, `@localess/live-preview` |
| `@localess/astro`        | Astro integration: native components, Visual Editor sync via reload or in-place live preview, dev toolbar                                        | `@localess/client`, `@localess/model`, `@localess/richtext`, `@localess/live-preview` |
| `@localess/vue`          | Vue integration: components, composables, Vite plugin, Visual Editor sync                                                                        | `@localess/client`, `@localess/model`, `@localess/richtext`, `@localess/live-preview` |
| `@localess/nuxt`         | Nuxt module wrapping `@localess/vue`: config-driven setup, a server-only token, component auto-registration, server client                       | `@localess/vue` (ADR 011)                                                             |
| `@localess/svelte`       | Svelte integration: components, stores, Vite plugin, Visual Editor sync                                                                          | `@localess/client`, `@localess/model`, `@localess/richtext`, `@localess/live-preview` |
| `@localess/cli`          | CLI for translations, type generation, and schema pull/push                                                                                      | `@localess/client`, `@localess/model`, `@localess/schema`                             |

`@localess/client`, `@localess/react`, `@localess/angular`, `@localess/astro`, `@localess/vue`, `@localess/svelte`, and `@localess/cli`
never depend on each other; the one sanctioned exception is `@localess/nuxt` → `@localess/vue` (a host-framework wrapper, ADR 011).
`@localess/model` depends on nothing; `@localess/richtext` and `@localess/schema` depend only on `@localess/model`, so the three form a root
tier with no dependencies outside it. `@localess/live-preview` also depends only on `@localess/model`.

**Requirements:** Node.js >= 24.0.0, npm >= 10.

## Hard Rules — Never Violate

1. **`@localess/client` is for servers and builds, with one exception.** It requires an API token; a Preview or Management token must never
   reach browser bundles, React Client Components, Angular browser code, or any client-side code. The exception is a Public token
   (read-only, published content and translations only), which is safe client-side, for a browser-only app (SPA): one that creates the
   `localessClient()` of `@localess/react`, `@localess/vue` or `@localess/svelte` in the browser, or calls `@localess/angular`'s
   `provideLocalessClient()` in `app.config.ts`, or, when its framework has no Localess package, imports `@localess/client` itself. An app
   with server rendering or prerendering has no token in the browser, in any framework. `@localess/cli`, `@localess/nuxt` (`token`) and the
   client an `@localess/astro` app creates take a token for the server only. → [ADR 001](decisions/001-server-side-only.md)

2. **`@localess/model` has zero dependencies of any kind; `@localess/richtext`, `@localess/schema`, and `@localess/live-preview` depend on
   `@localess/model` alone; `@localess/client` depends on `@localess/model` and `@localess/live-preview`.** `packages/model/package.json`
   has no `dependencies` key at all. `packages/richtext/package.json`, `packages/schema/package.json`, and
   `packages/live-preview/package.json` each have exactly one `dependencies` entry, `@localess/model`; `packages/client/package.json` has
   exactly two, `@localess/model` and `@localess/live-preview` — never add anything else. All five stay zero-_external_-dependency (no npm
   package outside this monorepo). `devDependencies` are fine. → [ADR 002](decisions/002-zero-production-deps.md),
   [ADR 007](decisions/007-shared-richtext-package.md), [ADR 008](decisions/008-schema-package.md),
   [ADR 009](decisions/009-shared-model-package.md), [ADR 013](decisions/013-live-preview-package.md)

3. **Package boundaries.** `@localess/live-preview` depends on `@localess/model`. `@localess/client` depends on `@localess/model` and
   `@localess/live-preview`. `@localess/react`, `@localess/angular`, `@localess/astro`, `@localess/vue`, and `@localess/svelte` depend on
   `@localess/client`, `@localess/model`, `@localess/richtext`, and `@localess/live-preview`; `@localess/cli` depends on `@localess/client`,
   `@localess/model`, and `@localess/schema`. They never depend on each other — except `@localess/nuxt` → `@localess/vue`, the one
   sanctioned host-framework-wrapper edge. → [ADR 005](decisions/005-package-boundary-discipline.md),
   [ADR 007](decisions/007-shared-richtext-package.md), [ADR 008](decisions/008-schema-package.md),
   [ADR 009](decisions/009-shared-model-package.md), [ADR 011](decisions/011-nuxt-module-depends-on-vue.md),
   [ADR 013](decisions/013-live-preview-package.md)

4. **Upstream check.** When changing `@localess/client`'s public API (add/remove/rename methods or types), check whether `@localess/react`,
   `@localess/angular`, `@localess/astro`, `@localess/vue`, `@localess/svelte`, and `@localess/cli` consume the changed surface and update
   them (and `@localess/nuxt`, through `@localess/vue`).

5. **Agent docs sync.** When changing a package's public API, options, or behavior, update the agent docs it ships. Every package keeps its
   reference in `packages/<name>/docs/*.md` and its rules and doc index in `packages/<name>/AGENTS.md`, whose part from the first `## `
   heading stays under 4096 bytes because `localess agents-md` copies it into users' projects; `node scripts/verify-agent-docs.mjs` checks
   links, the index, the budget, and that every export is documented, and `npm run test:docs` type-checks every code example (both after
   `npm run build`). Since 5.0.0 no package ships a `SKILL.md`. See `docs/decisions/014-agent-docs-in-packages.md`.

## Build & Test

```bash
# Build all packages (model, live-preview, richtext, client, schema, react, vue, svelte, cli, angular, astro, nuxt)
npm run build

# Build individual packages
npm run build:model     # build before running client/richtext/schema tests
npm run build:richtext   # build before running framework package tests
npm run build:live-preview  # build before build:client
npm run build:client
npm run build:schema     # build before running @localess/cli tests
npm run build:react
npm run build:vue
npm run build:svelte
npm run build:cli
npm run build:angular
npm run build:astro
npm run build:nuxt      # requires build:vue first

# Run Angular / AnalogJS playgrounds (every playground reads the mock Localess API: npm run e2e:mock first)
npm run start:angular-ssr
npm run start:angular-ssg
npm run start:angular-spa
npm run start:analog-ssr
npm run start:analog-ssg
npm run start:analog-spa

# Run all package tests
npm test

# Run a single package's tests
npm test --workspace=@localess/angular
npx vitest run packages/cli/src/commands/login/login.test.ts  # single file

# Run the built packages against a mock Localess API (after npm run build; see e2e/README.md)
npm run test:e2e
npm run test:docs      # type-checks every code example of the docs, READMEs and upgrade guide (about 5 seconds)
npm run test:playgrounds  # type-checks, lints and builds every playground against the mock, checks the output (starts its own mock)
npm run playgrounds:types  # writes every playground's localess.d.ts from the mock's schemas; run it after changing them
npm run test:browser      # opens the built playgrounds in Chromium (after test:playgrounds; npx playwright install chromium once)
npm run test:installed    # installs the packed packages in small apps with pnpm, outside the repository, builds and starts them (needs the network)
npm run test:editor       # opens the SPA and SSR playgrounds in the Visual Editor of a real Localess (needs Docker, after test:playgrounds)
npm run test:platform     # changes schemas from code on a real Localess with content: nothing may be lost (needs Docker)
npm run e2e:mock        # the mock alone, on http://127.0.0.1:4400

npm run lint            # ESLint, and Prettier for Markdown (CI); npm run lint:fix writes both
npm run test:scripts    # the tests of scripts/
```

Build tools per package:

- `@localess/model`, `@localess/client`, `@localess/richtext`, `@localess/live-preview`, `@localess/schema`, `@localess/react`,
  `@localess/vue`, `@localess/astro`: **Vite library mode** (`vite.config.mts`) → ESM-only `.js` + types (`"type": "module"`,
  [ADR 015](decisions/015-esm-only-packages.md)). Each of them runs a typecheck (tests included; astro's tests import `.astro` files that
  `tsc` can't resolve, so it checks its source alone) before building, since vitest strips types
- `@localess/cli`: **Vite library mode** (`vite.config.mts`) → ESM-only `dist/index.mjs`, no types — a CLI executable, not a library: only
  its `bin` is usable, and `exports` exposes only `./package.json` (ADR 015); typechecked (tests included) before building
- `@localess/svelte`: **`svelte-package`** (ESM-only) for the library surface, gated by a `svelte-check` typecheck step
- `@localess/angular`: **ng-packagr via Angular CLI** (`ng-package.json`, single `entryFile: src/public-api.ts`) → `dist/` with a unified
  entry (`fesm2022/`, `types/`) — no `/browser` or `/server` split
- `@localess/nuxt`: **`@nuxt/module-builder`** (`build.config.ts`) → `dist/module.mjs` plus an unbundled `dist/runtime/` shipped as-is —
  Nuxt modules need their own entry format, so Vite library mode does not apply (see ADR 011)

Tests use **vitest** everywhere, including `@localess/angular` (via the Angular CLI's `@angular/build:unit-test` builder with
`runner: "vitest"`).

## Code Style

- TypeScript strict mode with `noImplicitAny: false`. TypeScript 6.0 (`~6.0.3` in the root `package.json`: Angular 22's compiler accepts 6.0
  only). Its `types` default is `[]`, so a package whose source or tests use Node.js APIs lists `"types": ["node"]` in its tsconfig (client,
  cli, richtext).
- `vite`, `vite-plugin-dts`, `vitest`, `@vitest/coverage-v8`, `typescript`, `@types/node`, and `@vue/language-core` (`vite-plugin-dts`'s
  optional peer for `.vue` files, which it resolves from the root) are listed in the root `package.json` only, never in a package's
  `dependencies` or `devDependencies` (checked by `scripts/shared-tools.test.mjs`). Playgrounds list their own, as a user's app would. The
  root also lists `cookie` 2: SvelteKit 3 and Astro leave it external in their server builds, which then load the copy at the repo root,
  where Express would otherwise put `cookie` 0.7.
- Kebab-case file names (`content-asset.ts`, `use-localess.ts`)
- JSDoc on public API only (exported types, functions, parameters)
- No inline comments explaining what code does
- No barrel re-exports except in `index.ts` / `public-api.ts` files
- Markdown is formatted with Prettier (`.prettierrc`: 140 columns, `proseWrap: always`); `npm run lint` checks it and `npm run lint:fix`
  writes it. `.prettierignore` leaves out each package's `AGENTS.md` (padded tables would break its 4096-byte budget), the playgrounds'
  `AGENTS.md` (written by Next.js and Analog) and the installed skills in `.agents/` and `.claude/`. In a table, escape a `|` inside a code
  span (`` `text\|json` ``).

## Package Reference

| Document                                | Contents                                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [docs/client.md](client.md)             | `@localess/client` — contributor notes; the user-facing reference is `packages/client/docs/`             |
| [docs/model.md](model.md)               | `@localess/model` — contributor notes; the user-facing reference is `packages/model/docs/`               |
| [docs/richtext.md](richtext.md)         | `@localess/richtext` — contributor notes; the user-facing reference is `packages/richtext/docs/`         |
| [docs/live-preview.md](live-preview.md) | `@localess/live-preview` — contributor notes; the user-facing reference is `packages/live-preview/docs/` |
| [docs/schema.md](schema.md)             | `@localess/schema` — contributor notes; the user-facing reference is `packages/schema/docs/`             |
| [docs/react.md](react.md)               | `@localess/react` — contributor notes; the user-facing reference ships in `packages/react/docs/`         |
| [docs/angular.md](angular.md)           | `@localess/angular` — contributor notes; the user-facing reference is `packages/angular/docs/`           |
| [docs/vue.md](vue.md)                   | `@localess/vue` — contributor notes; the user-facing reference is `packages/vue/docs/`                   |
| [docs/nuxt.md](nuxt.md)                 | `@localess/nuxt` — contributor notes; the user-facing reference is `packages/nuxt/docs/`                 |
| [docs/svelte.md](svelte.md)             | `@localess/svelte` — contributor notes; the user-facing reference is `packages/svelte/docs/`             |
| [docs/astro.md](astro.md)               | `@localess/astro` — contributor notes; the user-facing reference is `packages/astro/docs/`               |
| [docs/cli.md](cli.md)                   | `@localess/cli` — contributor notes; the user-facing reference ships in `packages/cli/docs/`             |
| [docs/decisions/](decisions/)           | ADRs — the WHY behind hard constraints                                                                   |
| [docs/roadmap/](roadmap/)               | What is planned, and the record of what was done                                                         |

## Contributor Guide

See `CLAUDE.md` at the repo root for contributor rules, code style, and how to extend each package.
