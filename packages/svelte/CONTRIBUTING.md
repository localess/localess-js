# Contributing to @localess/svelte

Svelte 5 integration layer. Depends on `@localess/client`, `@localess/model`, `@localess/richtext`, and `@localess/live-preview`. Components
never fetch data — they accept content as props.

`@localess/client` is an implementation detail of this package. Consumer-facing code (playgrounds, docs, examples) must only ever import
from `@localess/svelte` — never `@localess/client` directly. If something from `@localess/client` isn't re-exported yet, add it to
`src/lib/index.ts`'s re-exports rather than telling consumers to import `@localess/client` themselves.

**`src/lib/models/index.ts`, `src/lib/utils/index.ts`, and `src/lib/client.ts` are the only files allowed to import from
`@localess/client`.** Each has one job:

- `models/index.ts` — every `@localess/client` **type** the package or its users need (the client's options and its methods' params
  included), plus the error classes `LocalessApiError` and `LocalessNetworkError` (classes, but consumed in type position via
  `catch`/`instanceof`, so they live with the domain model). It also re-exports the richtext model types, and it takes the sync event types
  (`EventToAppOf`, `EventToAppType`, `LiveEdit`) from `@localess/live-preview`, never from the client, whose re-exports of them are
  deprecated. `models/options.ts` defines `LocalessOptions`, what `defineLocaless()` takes, and other sibling files (e.g.
  `models/components.ts`) hold package-specific derived types built from `@localess/model` types. `@localess/model` types never pass through
  here: it holds types only, so every file imports them straight from `@localess/model`, and `index.ts` re-exports them all with
  `export type * from '@localess/model'`.
- `utils/index.ts` — every plain **function** the package needs: `applyLiveEdit`, `createSyncController`, `isBrowser`, `isIframe`,
  `isServer`, `localessEditable`, `localessEditableField` from `@localess/live-preview` (the only file importing `@localess/live-preview`
  functions), `buildAssetQueryString` and `logLocalessConfig` from `@localess/client`, for the asset URLs and the configuration
  `defineLocaless()` and `localessClient()` print, `localessTokenProblem` and `localessTokenType`, which `index.ts` re-exports, and
  `findLink`, `findReference`, `findAsset`, `schemaTypeName` from `@localess/model` (the only file importing its helpers; its types are
  imported anywhere). Not `localessClient` — see below.
- `client.ts` — the module-level state `defineLocaless()` sets (component registry, Visual Editor sync, asset address), and
  `localessClient`: the client's own, which also prints how it is configured. The package itself never creates a client: the app does, in a
  file of its own, so a token never comes near the code that renders. Keep the two apart (`docs/decisions/001-server-side-only.md`).

Every other file in this package — including `index.ts` — imports what it needs from `./models`/`../models`, `./utils`/`../utils`, or
`./client`/`../client` instead (adjust relative depth as needed). When a new file needs something from `@localess/client` that none of the
three re-exports yet, add it to whichever matches. This keeps the client-package boundary auditable at three well-known files instead of
scattered across every component and store.

The same discipline applies to `@localess/richtext` (ADR 007): **`src/lib/components/LocalessRichText.svelte` is the only file allowed to
import `@localess/richtext` values**; `src/lib/models/index.ts` re-exports the richtext model **types** (`LocalessRichTextNode` etc.) for
everything else, and `src/lib/models/rich-text.ts` builds the types of the `components` and `attributes` props from them.

`LocalessRichText.svelte` holds no rendering rules: `buildRichTextTree` resolves the content, overrides and attributes, and the template
walks its result with a recursive snippet. A void or empty element has a branch of its own, since `<svelte:element>` with children warns in
development for a void tag. The tests run the shared fixtures in the browser build and in the server build.

`@localess/svelte`'s `client.ts` has the same functions, names and behavior as `@localess/react`'s `src/core/client.ts`, with Svelte's
`Component` type. ADR 005 forbids extracting this into a shared package, so keep this a manual-sync discipline: when fixing a bug here,
check `packages/react/src/core/client.ts` and `packages/vue/src/client.ts` for the same bug.

## Package Layout

`@localess/svelte` has a single build root: `src/lib/**` — the library surface (components, stores, the Vite plugin), built by
`svelte-package` (ESM-only, ships `.svelte` files as-is). `src/routes/+page.svelte` and `src/app.html` are only the SvelteKit dev shell for
`npm run dev` (`vite dev`); they are not part of the library, not shipped, and excluded from coverage (`src/routes/**` in
`vitest.config.ts`). `src/lib/__fixtures__/` holds test-only harness components, excluded from the published package via `package.json`
`files`.

`svelte-package` also has no way to exclude `*.test.*` files from `dist/` — they get shipped as `.test.js`/`.test.d.ts` alongside real
source. This is handled at the `package.json` `files` field level instead, via negation patterns (`"!dist/**/*.test.*"`,
`"!dist/__fixtures__"`) — `npm pack`/`npm publish` respect these even though the files still exist locally in `dist/` after a build. Don't
try to "fix" this by deleting them from `dist/` in a build step; the negation-pattern approach is simpler and doesn't require a cleanup
script.

## Extending the Vite Plugin

`src/lib/vite/` is the `@localess/svelte/vite` entry, with the same files as `packages/vue/src/vite/` and `packages/react/src/vite/`:

- `vite-plugin-localess-components.ts` — `virtual:localess-components`: the registry (`components` entries, then the `.svelte` files of
  `componentsDir`, matched by `schemaTypeName`, ADR 016) and the fallback component.
- `vite-plugin-localess-init.ts` — `virtual:localess`, the generated `defineLocaless()` call.
- `vite-plugin-localess-config-message.ts` — prints the configuration in the terminal; the generated call passes `__configPrinted`, so it
  does not print again.
- `localess.ts` — `localess()`, the public entry point.
- `virtual-modules.d.ts` — the types-only `@localess/svelte/vite/virtual-modules` entry, which `svelte-package` copies to `dist/vite/`.

Rules:

- **Keep it the same as the React and Vue plugins:** options, module names, messages. A change to one goes into the others. A missing
  `origin` or `spaceId` throws when `virtual:localess` is loaded, not in `localess()`, because `svelte-kit sync` loads the Vite config on
  install, before a fresh clone has its environment variables.
- `components` and `fallbackComponent` stay file paths, resolved with `this.resolve`: the modules are generated as strings.
- `vite-plugin-localess-init.ts` writes only the options it names into the browser bundle. Never add a token, or an option that could hold
  one.
- `svelte-kit-ssg`, `svelte-kit-spa` and `svelte-spa` (Vite without SvelteKit) use the plugin; `svelte-kit-ssr` calls `defineLocaless()` by
  hand, so both ways stay tested.

## Adding a New Store

**1. Create `src/lib/stores/<name>.ts`:**

```typescript
import { readable, type Readable } from 'svelte/store';
import { localessSyncOn } from '../client';

export function myStore(): Readable<unknown> {
  return readable(undefined, set => {
    localessSyncOn(/* ... */, set);
    return () => {};
  });
}
```

Rules:

- Subscribe via `localessSyncOn(event, callback)` / `localessSyncOnChange(callback)` from `../client`, not `window.localess?.on()` directly
  — it wraps the `isSyncEnabled()` check and the sync controller's `ready()` wait (avoiding a race where `window.localess` isn't set yet),
  and narrows the callback's event type.
- `localessSyncOn` and `localessSyncOnChange` return an unsubscribe function: return it from the store's start function, as
  `localess-sync.ts` does.

**2. Export from `src/lib/index.ts`.**

**3. Add a test** using `svelte/store`'s `get()` to read the current value.

**4. Document it** in `docs/visual-editor.md` (or the topic it belongs to) with a usage example, and in `docs/api-reference.md`.

## Hard Constraints

- **No data fetching in components.** `<LocalessComponent>`, `<LocalessDocument>`, and consumer components accept content (`data`, `assets`,
  `links`, `references`, or the full `document`) as props only.
- **No dependency on `@localess/react`, `@localess/angular`, `@localess/vue`, or `@localess/cli`.** ADR 005 — depend only on
  `@localess/client`, `@localess/model`, `@localess/richtext`, and `@localess/live-preview`.
- **No token in `defineLocaless()`.** It runs in the browser. Only `localessClient()` takes one.
- **Relative imports are fully specified**: `'./client.js'`, `'../models/index.js'`, as SvelteKit's packaging docs require. The tsconfig
  uses `NodeNext`, so `svelte-check` rejects one without an extension. Don't add a `#lib` alias (SvelteKit 3's replacement for `$lib`) for
  `src/lib`: under `NodeNext` it would need an extension too, and a relative path says the same.
- **Attributes for the Visual Editor are spread, not set by an action.** An action runs only in the browser, after hydration, so the
  server-rendered HTML would lack them: `localessEditable` was an action until 5.0.0, and its blocks had no `data-ll-id` until the page
  hydrated. A helper that gives attributes returns an object for `{...helper()}`, as `localessEditable` and `localessEditableField` do.
- **`defineLocaless()` sets module-level state only**, no Svelte context, so it can run anywhere before the first render. The docs put it in
  the root layout, which runs on the server and in the browser.

## Build

```bash
npm run build:svelte
# or from packages/svelte/
npm run build
```

Runs, in order: `typecheck` (`svelte-check`), `build:lib` (svelte-package, then `scripts/declaration-imports.mjs`), `publint`. Output:
`dist/index.js` + `.d.ts`, component `.svelte` files.

`scripts/declaration-imports.mjs` rewrites the `.svelte` imports in the emitted `.d.ts` files to `.svelte.js`
(`'./components/LocalessComponent.svelte.js'`). `svelte-package` keeps `'./components/LocalessComponent.svelte'`, and under
`moduleResolution: nodenext` TypeScript adds no extension, so it doesn't find `LocalessComponent.svelte.d.ts`: it falls back to Svelte's
ambient `*.svelte` module, the components lose their props types and `escapeAttr`, `escapeHtml` and `sanitizeUrl` become `any`. `.svelte.js`
maps to that `.d.ts` under `nodenext` and `bundler` alike; the `.js` files keep `.svelte`, which Svelte-aware bundlers load. The script then
fails the build if any relative import in a `.d.ts` has no declaration file. Its tests (`scripts/declaration-imports.test.ts`) run with the
package's.

Run `npm run typecheck` on its own (`svelte-kit sync && svelte-check --tsconfig ./tsconfig.json`) to catch type errors without building —
`svelte-package` only transpiles and does not type-check, so this is the only thing in the build that does.

## Agent docs

The user-facing reference ships in the package: `AGENTS.md` (rules and a doc index) and `docs/*.md` (one file per topic), both in
`package.json` `files` (ADR 014). The part of `AGENTS.md` from its first `## ` heading stays under 4096 bytes: `localess agents-md` copies
it into users' projects. A new doc file goes in the `AGENTS.md` index and the README's documentation table. After `npm run build:svelte`,
check with:

```bash
node scripts/verify-agent-docs.mjs svelte   # from the monorepo root
```

It fails on a broken link or anchor, a doc missing from the index, the byte budget, or an export the docs never mention.
