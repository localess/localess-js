# Contributing to @localess/svelte

Svelte 5 integration layer. Depends on `@localess/client`, `@localess/model`, `@localess/richtext`, and `@localess/live-preview`. Components
never fetch data — they accept content as props.

`@localess/client` is an implementation detail of this package. Consumer-facing code (playgrounds, docs, examples) must only ever import
from `@localess/svelte` — never `@localess/client` directly. If something from `@localess/client` isn't re-exported yet, add it to
`src/lib/index.ts`'s re-exports rather than telling consumers to import `@localess/client` themselves.

**`src/lib/models/index.ts`, `src/lib/utils/index.ts`, and `src/lib/client.ts` are the only files allowed to import from
`@localess/client`.** Each has one job:

- `models/index.ts` — every `@localess/client` **type** the package needs, plus `LocalessApiError` (a class, but consumed in type position
  via `catch`/`instanceof`, so it lives with the domain model). It also re-exports the richtext model types, and it takes the sync event
  types (`EventToAppOf`, `EventToAppType`, `LiveEdit`) from `@localess/live-preview`, never from the client, whose re-exports of them are
  deprecated. `models/options.ts` additionally defines `LocalessSvelteInitOptions` (extends `LocalessClientOptions` with
  `components`/`fallbackComponent`/`enableSync`) — it imports `LocalessClientOptions` from `@localess/client` directly since it's part of
  the `models/` boundary role, same as `@localess/react`'s `core/models/options.ts`. Other sibling files (e.g. `models/components.ts`) hold
  package-specific derived types built from `@localess/model` types. `@localess/model` types never pass through here: it holds types only,
  so every file imports them straight from `@localess/model`, and `index.ts` re-exports them all with
  `export type * from '@localess/model'`.
- `utils/index.ts` — every plain **function** the package needs: `applyLiveEdit`, `createSyncController`, `isBrowser`, `isIframe`,
  `isServer`, `localessEditable`, `localessEditableField` from `@localess/live-preview` (the only file importing `@localess/live-preview`
  functions), `logLocalessConfig` from `@localess/client`, which `defineLocaless()` calls to print the configuration, and `findLink`,
  `findReference`, `findAsset` from `@localess/model` (the only file importing its helpers; its types are imported anywhere). Not
  `localessClient` — see below.
- `client.ts` — the one place that calls `localessClient(...)` and wraps it in the singleton (client instance + component registry + Visual
  Editor sync state) that the rest of the package reads through `defineLocaless()`/`getLocalessClient()`. `localessClient` is a callable
  factory, not a type or a stateless helper, so it's imported here directly rather than re-exported through `models` or `utils`.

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

`@localess/svelte`'s `client.ts` (client/registry/sync state) is a hand-ported near-duplicate of `@localess/vue`'s equivalent module — same
function names and behavior, Vue's `Component` type swapped for Svelte's. ADR 005 forbids extracting this into a shared package, so keep
this a manual-sync discipline: when fixing a bug here, check `packages/vue/src/client.ts` for the same bug.

## Package Layout

`@localess/svelte` has a single build root: `src/lib/**` — the library surface (components, stores, context), built by `svelte-package`
(ESM-only, ships `.svelte` files as-is). `src/routes/+page.svelte` and `src/app.html` are only the SvelteKit dev shell for `npm run dev`
(`vite dev`); they are not part of the library, not shipped, and excluded from coverage (`src/routes/**` in `vitest.config.ts`).
`src/lib/__fixtures__/` holds test-only harness components, excluded from the published package via `package.json` `files`.

There is no Vite plugin in this package. Component registration and client initialization both go through `defineLocaless()` (see "Hard
Constraints" below) — pass a `components` map directly rather than auto-discovering it via a Vite virtual module. This was tried (a
`src/vite/`-based `localess()` plugin mirroring `@localess/react/vite`) and removed: `defineLocaless()`'s `setContext` call only works when
invoked synchronously during a component's own initialization, and a Vite virtual module's top-level code always finishes evaluating
_before_ the importing component's function body runs (per the ES module spec) — so a generated module can never safely call it. Don't
reintroduce a Vite plugin here without solving that constraint first (e.g. dropping `setContext` in favor of the plain singleton `client.ts`
already uses).

`svelte-package` also has no way to exclude `*.test.*` files from `dist/` — they get shipped as `.test.js`/`.test.d.ts` alongside real
source. This is handled at the `package.json` `files` field level instead, via negation patterns (`"!dist/**/*.test.*"`,
`"!dist/__fixtures__"`) — `npm pack`/`npm publish` respect these even though the files still exist locally in `dist/` after a build. Don't
try to "fix" this by deleting them from `dist/` in a build step; the negation-pattern approach is simpler and doesn't require a cleanup
script.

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
- `window.localess` has no `.off()` method — the store's unsubscribe function can be a no-op.

**2. Export from `src/lib/index.ts`.**

**3. Add a test** using `svelte/store`'s `get()` to read the current value.

**4. Document it** in `docs/visual-editor.md` (or the topic it belongs to) with a usage example, and in `docs/api-reference.md`.

## Hard Constraints

- **No data fetching in components.** `<LocalessComponent>`, `<LocalessDocument>`, and consumer components accept content (`data`, `assets`,
  `links`, `references`, or the full `document`) as props only.
- **No dependency on `@localess/react`, `@localess/angular`, `@localess/vue`, or `@localess/cli`.** ADR 005 — depend only on
  `@localess/client`, `@localess/model`, `@localess/richtext`, and `@localess/live-preview`.
- **No secret token anywhere in this package.** Only a public (read-only) token flows through `defineLocaless`.
- **Relative imports are fully specified**: `'./client.js'`, `'../models/index.js'`, as SvelteKit's packaging docs require. The tsconfig
  uses `NodeNext`, so `svelte-check` rejects one without an extension. Don't add a `#lib` alias (SvelteKit 3's replacement for `$lib`) for
  `src/lib`: under `NodeNext` it would need an extension too, and a relative path says the same.
- **Attributes for the Visual Editor are spread, not set by an action.** An action runs only in the browser, after hydration, so the
  server-rendered HTML would lack them: `localessEditable` was an action until 5.0.0, and its blocks had no `data-ll-id` until the page
  hydrated. A helper that gives attributes returns an object for `{...helper()}`, as `localessEditable` and `localessEditableField` do.
- **`defineLocaless()` must be called during component initialization**, not inside `onMount`, an event handler, or a `+layout.ts` —
  Svelte's `setContext` requires it.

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
