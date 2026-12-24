# ADR 015 — Every package is ESM-only

**Status:** Accepted, and done for every package in 5.0.0; supersedes [ADR 004](004-dual-cjs-esm-exports.md). Migrated: `@localess/model`,
`@localess/astro`, `@localess/live-preview`, `@localess/richtext`, `@localess/client`, `@localess/schema`, `@localess/react`,
`@localess/vue`. Already ESM-only: `@localess/svelte`, `@localess/nuxt`, `@localess/angular`, `@localess/cli`. **Date:** 2026-12-21
**Applies to:** every published package

## Context

ADR 004 published the Vite library packages twice, as CommonJS (`dist/index.js`) and ESM (`dist/index.mjs`), because a CommonJS file could
not `require()` an ES module. That reason is gone:

- **Node.js loads ES modules with `require()`**, without a flag, since 20.19 and 22.12, as long as the module graph has no top-level
  `await`. Every package requires Node.js 24 (`engines`), and none has one.
- **TypeScript 5.8** type-checks `require()` of ESM under `module: nodenext`. **TypeScript 6.0** makes `module: esnext` the default,
  "acknowledging that ESM is now the dominant module format", and deprecates `moduleResolution: node10` and `classic`; 7.0 removes them.
  What remains is `nodenext` for code Node.js runs and `bundler` for bundled apps.
- **Every supported framework loads ESM**: Next.js, React Router, TanStack Start, AnalogJS, SvelteKit, Nuxt and Astro build with Vite,
  webpack/Turbopack or esbuild, as does the Angular CLI.

And the dual build had costs of its own:

- **The types were wrong for ESM.** One `index.d.ts` served both conditions, and without `"type": "module"` TypeScript reads it as CommonJS,
  so under `nodenext` an ESM import got CommonJS types ("Masquerading as CJS" in Are the Types Wrong).
- **The dual package hazard.** An app that loads both copies of a package gets two modules: two `LocalessApiError` classes that fail each
  other's `instanceof`, and in `@localess/live-preview` two copies of the state that shares the sync script load.
- Twice the build output, and two module systems to keep in mind in every `exports` entry.

## Decision

Every package publishes ES modules only:

- `package.json` has `"type": "module"`; `main` and `types` point at `./dist/index.js` and `./dist/index.d.ts` for tools that don't read
  `exports`; there is no `module` field.
- Each `exports` entry gives `types` and `default`, no `import`/`require` pair. `default` also matches a `require()`, which Node.js 24
  serves from the ES module.
- Vite builds with `formats: ['es']` and names the output `.js`.
- Relative imports in source carry a `.js` extension (`'./find-link.js'`, `'./models/index.js'`), and the package's tsconfig uses `module`
  and `moduleResolution` `NodeNext`, which rejects one without. The declarations keep those specifiers, so they resolve under `nodenext` as
  well as `bundler`.
- A package that reports its own version reads `__LOCALESS_VERSION__`, set by `define` in `vite.config.mts` (and `vitest.config.mts`, where
  a package has one) from `package.json` and declared in `src/version.d.ts`. Under `NodeNext` a JSON file can only be imported whole
  (`import packageJson from '../package.json' with { type: 'json' }`), and the bundle would then carry the whole manifest instead of one
  string.

## Consequences

- **CommonJS apps on Node.js 24** keep working: `require('@localess/client')` returns the module. TypeScript needs `module: nodenext` (5.8+)
  to accept that `require` when the project itself is type-checked as CommonJS.
- **Jest** transforms none of `node_modules` by default. Recent Jest loads ES modules through `require()` on Node.js 24.9+ with
  `--experimental-vm-modules`; otherwise a project adds `transformIgnorePatterns: ['node_modules/(?!@localess/)']`. Vitest needs nothing.
- **For contributors:** write relative imports with `.js`; never use `__dirname`, `require` or `require.resolve` in package source (use
  `import.meta.url` / `import.meta.dirname`); a new entry point needs a `build.lib.entry` and an `exports` subpath with `types` and
  `default`. A subpath of a package with no `exports` map names its file, as Node.js requires of an ES module (`'next/cache.js'`, and in a
  build's `external` too). Ambient `declare module '…'` declarations go in a `.d.ts` file, copied to `dist` by the dts plugin
  (`copyDtsFiles: true`): in a `"type": "module"` package every `.ts` file is a module, where they would be augmentations of modules that
  don't exist, but a declaration file is not (`@localess/react`'s `src/vite/virtual-modules.d.ts`, a types-only subpath). A declaration that
  imports a `.vue` file names its compiled `.js` (`'./components/localess-component.vue.js'`, rewritten by `beforeWriteFile` in
  `@localess/vue`'s dts plugin): `nodenext` adds no extension, so it would not find `localess-component.vue.d.ts` from
  `'./components/localess-component.vue'`. `@localess/svelte` does the same for `.svelte` (`'./components/LocalessComponent.svelte.js'`), in
  `scripts/declaration-imports.mjs` after `svelte-package`, which has no hook for it.
- `scripts/pack-smoke-test.mjs` still checks that every declared target is in the tarball.
