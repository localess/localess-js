# Contributing to @localess/react

React integration layer. Depends on `@localess/client`, `@localess/model`, `@localess/richtext`, and `@localess/live-preview`. Components
never fetch data — they accept server-fetched data as props.

`@localess/client` is an implementation detail of this package. Consumer-facing code (playgrounds, docs, examples — including
`vite.config.ts`/`react-router.config.ts`-style build scripts that need a standalone client for tasks like prerender-path enumeration) must
only ever import from `@localess/react` or one of its subpath exports (`@localess/react/ssr`, `@localess/react/rsc`, `@localess/react/vite`,
`@localess/react/vite/virtual-modules`) — never `@localess/client` directly. If something from `@localess/client` isn't re-exported yet, add
it to the appropriate export surface's re-exports (`src/index.ts` for the SPA export, `src/ssr/index.ts` for server-only) rather than
telling consumers to import `@localess/client` themselves.

**`src/core/models/`, `src/core/utils/`, and `src/core/client.ts` are the only places allowed to import from `@localess/client` directly.**
Each has one job:

- `core/models/` — every `@localess/client` **type** the package needs, plus `LocalessApiError` (a class, but consumed in type position via
  `catch`/`instanceof`, so it lives with the domain model). `core/models/sync.ts` re-exports the sync event types from
  `@localess/live-preview`, never from the client, whose re-exports of them are deprecated. `core/models/index.ts` also re-exports the rich
  text model types from `@localess/richtext`. `@localess/model` types never pass through here: it holds types only, so every file imports
  them straight from `@localess/model`, and each public entry point (`src/index.ts`, `src/ssr/index.ts`) re-exports them all with
  `export type * from '@localess/model'`. `core/models/options.ts` additionally defines the React-specific `LocalessOptions` type (extends
  `LocalessClientOptions` with `components`/`fallbackComponent`/`enableSync`) and `AnyLocalessComponent`;
  `core/models/localess-schema-props.ts` defines `LocalessSchemaProps`, the props contract for registered schema components.
- `core/utils/` — every `@localess/client` plain **function** the package needs (`buildAssetQueryString`, `localessCacheTags`). Not
  `localessClient` — see below. It is also the only boundary to the **functions** of `@localess/live-preview` (ADR 013): `isBrowser`,
  `isIframe`, `isServer`, `loadLocalessSync`, `localessEditable`, `localessEditableField`, `createSyncController`, `applyLiveEdit`, and to
  the helpers of `@localess/model`: `findLink`, `findReference`, `findAsset`, `schemaTypeName`.
- `core/utils/config-message.ts` — `logLocalessConfig`, apart from `core/utils/index.ts`, whose exports are public.
- `core/client.ts` — the one place that calls `localessClient(...)` and wraps it in the singleton (client instance + component registry +
  Visual Editor sync state) that the rest of the package reads through `localessInit()`/`getLocalessClient()`. `localessClient` is a
  callable factory, not a type or a stateless helper, so it's imported here directly rather than re-exported through `core/models` or
  `core/utils`.

Every other file in this package — including the public entry points (`index.ts`, `src/ssr/index.ts`, `src/rsc/index.ts`) — imports the
types/values it needs from `./core/models`, `./core/utils`, or `./core/client` (relative path per file depth) instead. When a new file needs
something from `@localess/client` that none of the three re-exports yet, add it to whichever matches. (`src/vite/` imports nothing from
`@localess/client` directly — the generated `virtual:localess-init` code imports `localessInit` from `@localess/react` as a string.)

**One documented exception:** `src/ssr/index.ts` re-exports `localessClient` directly from `@localess/client` (not through `core/client`)
for standalone build-time scripts (e.g. a `vite.config.ts` enumerating prerender paths) that need a client instance outside the
`localessInit()`/`getLocalessClient()` singleton lifecycle — see the comment above that re-export. This is a public-entry-point
pass-through, the same kind of sanctioned exception `@localess/angular`'s `public-api.ts` has for the whole client surface — it isn't a
second "wrap the client" file.

The same discipline applies to `@localess/richtext` (ADR 007): **`src/core/richtext.ts` is the only file allowed to import
`@localess/richtext` values** — it hosts the ReactNode walker; `src/core/models/index.ts` re-exports the richtext model **types**
(`LocalessRichTextNode` etc.), and `src/core/components/localess-rich-text.tsx` may take a type-only import. Everything else imports through
`../richtext` or the models barrel.

## Entry Points and Directory Layout

`vite.config.mts` builds five entries, listed in `package.json`'s `exports` map:

| Entry                                  | Source                          | Contents                                                                                                                                                                                    |
| -------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@localess/react`                      | `src/index.ts`                  | `core/client`, `core/components`, `core/hooks`, `core/richtext`, `core/utils`, and `core/models` types                                                                                      |
| `@localess/react/ssr`                  | `src/ssr/index.ts`              | `LocalessServerComponent` / `LocalessServerDocument` (no `data-ll-*` attrs, no sync), the non-sync subset of `core/client`, rich text, utils, types, plus the `localessClient` pass-through |
| `@localess/react/rsc`                  | `src/rsc/index.ts`              | Everything from `/ssr`, plus `LocalessComponent`, `useLocaless`, `useLocalessContent`, the sync functions, and its own `LocalessDocument`                                                   |
| `@localess/react/vite`                 | `src/vite/index.ts`             | `localess()` Vite plugin and its option types                                                                                                                                               |
| `@localess/react/vite/virtual-modules` | `src/vite/virtual-modules.d.ts` | Ambient `declare module` for `virtual:localess-init` / `virtual:localess-components`. Types only: its `exports` entry has no `default`                                                      |

`src/rsc/` is the Server-Action-driven live-edit pipeline: `localess-document.tsx` (a Server Component — reads any pending edit from
`live-edit-cache.ts` via `consumeLiveEdit(document.id)`, applies it with `applyLiveEdit`, renders `LocalessComponent`, and mounts
`LiveEditListener`), `live-edit-listener.tsx` (`'use client'` — subscribes to `input`/`change`/`save`/`publish`/`unpublish` and calls the
action, through one module-level sync controller shared by every listener on the page, whose `onDocument` replays an edit sent before a
listener mounted; it sends an edit without maps with those of the edit before, since the page fetches its document again for each edit and
the cache is read once), `live-edit-action.ts` (`'use server'` — writes/clears the `globalThis` cache and calls `next/cache`'s
`revalidatePath` when `process.env.NEXT_RUNTIME` is set), and `live-edit-cache.ts`. `next` is an optional peer dependency and
`next/cache.js` is a build external, imported dynamically: Next.js has no `exports` map, so an ES module names the file. The `/rsc` entry
deliberately does **not** re-export `core/components/localess-document.tsx` (the client-side `LocalessDocument`); that one is only on the
default export.

## Adding a New Component

**1. Create `src/core/components/<name>.tsx`:**

```typescript
import { forwardRef } from 'react';

import { Assets, ContentData, Links, References } from '../models';
import { localessEditable } from '../utils';

export type MyComponentProps<T extends ContentData = ContentData> = {
  data: T;
  links?: Links;
  references?: References;
  assets?: Assets;
};

export const MyComponent = forwardRef<HTMLElement, MyComponentProps>(({ data, links, references, assets, ...restProps }, ref) => {
  return (
    <div ref={ref} {...localessEditable(data)} {...restProps}>
      {/* render data fields here */}
    </div>
  );
});
```

Rules:

- Always use `forwardRef` so consumers can attach refs.
- Always spread `{...localessEditable(data)}` on the root element — it adds `data-ll-id` and `data-ll-schema` attributes for Visual Editor
  targeting (always emitted; inert outside the Visual Editor iframe).
- Always spread `{...restProps}` on the root element so className, style, etc. pass through.
- Accept `links`, `references`, and `assets` as optional props and forward them to child `LocalessComponent` instances.
- Start the file with `'use client'` only when it imports a client-only React API (`useState`, `useEffect`, `useRef`, `createContext`, …),
  as `src/core/components/localess-document.tsx` does. Next.js's webpack build rejects a Server Component graph that imports one, even
  unused, and `/rsc` and the root entry are imported from Server Components. `src/client-directives.test.ts` fails when the directive is
  missing. Every other component stays server-safe with no directive, and the consumer declares the boundary.
- Never call `getLocalessClient()` or fetch data inside a component.

**2. Export from `src/core/components/index.ts`:**

```typescript
export * from './my-component';
```

**3. Update the agent docs**: the new component, its props and a usage example in the topic file of `packages/react/docs/` it belongs to,
its export in `docs/api-reference.md`, and `AGENTS.md` if it adds a rule or a doc file. `node scripts/verify-agent-docs.mjs react` (after
`npm run build:react`) fails until every export is documented.

## Adding a New Hook

**1. Create `src/core/hooks/use-<name>.ts`:**

```typescript
import { useEffect, useState } from 'react';

import { ContentData } from '../models';
import { getLocalessClient, localessSyncOn } from '../client';

export const useMyHook = <T extends ContentData = ContentData>(param: string): T | undefined => {
  const [data, setData] = useState<T>();
  const client = getLocalessClient();

  useEffect(() => {
    async function load() {
      // fetch using client, setData with result
      localessSyncOn(['input', 'change'], event => {
        setData(event.data as T);
      });
    }
    load();
  }, [param, client]);

  return data;
};
```

Rules:

- The hook's file starts with `'use client'` (`src/client-directives.test.ts` checks it): `/rsc` re-exports the hooks, and Next.js's webpack
  build rejects a Server Component graph that imports `useState` or `useEffect` from an unmarked module. Callers are still Client
  Components.
- Subscribe via `localessSyncOn(event, callback)` instead of `window.localess?.on()` directly — it wraps the `isSyncEnabled()` check and the
  `localessSyncReady()` wait (which resolves once the sync script has loaded, avoiding a race where `window.localess` isn't set yet), and
  narrows the callback's event type to the subscribed event(s). Use `localessSyncOnChange(callback)` instead of
  `window.localess?.onChange()` as a shorthand for `localessSyncOn(['input', 'change'], callback)` — its callback receives only the
  `input`/`change` variant, not the full `EventToApp` union.
- `window.localess` has no `.off()` method — do not attempt cleanup.

**2. Export from `src/core/hooks/index.ts`:**

```typescript
export * from './use-my-hook';
```

**3. Update the agent docs**: the hook signature and a usage example in `packages/react/docs/components.md` (or the topic file it belongs
to), and its export in `docs/api-reference.md`.

## Extending the Vite Plugin

The Vite plugin lives in `src/vite/`:

- `vite-plugin-localess-components.ts` — `virtual:localess-components`, the component registry and fallback component
  (`generateComponentsModuleCode` builds the module source; `components` and `fallbackComponent` paths are resolved with `this.resolve` and
  throw if missing). Files and `_schema` match by `schemaTypeName`, imported in the generated code from `@localess/react` (ADR 016); its
  tests run the generated module with its imports stubbed.
- `vite-plugin-localess-init.ts` — `virtual:localess-init`, the generated `localessInit()` call (identical on SSR and client graphs), and
  the `LocalessInitOptions` type.
- `vite-plugin-localess-config-message.ts` — prints the configuration in the terminal (`logLocalessConfig` with Vite's logger). The
  generated `localessInit()` call passes the internal `__configPrinted`, so it does not print again.
- `localess.ts` — `localess()`, the public entry point combining the three plugins; validates `origin`/`spaceId`/`token`; `componentsDir`
  has no default (ADR 016).
- `index.ts` — the `@localess/react/vite` entry (`localess`, `LocalessOptions`, `LocalessInitOptions`).
- `virtual-modules.d.ts` — the `@localess/react/vite/virtual-modules` entry: ambient `declare module` declarations so
  `import 'virtual:localess-init'` type-checks in consumers (added to their tsconfig `types`). A hand-written declaration file, not a build
  entry: the dts plugin copies it to `dist/vite/` (`copyDtsFiles: true`), and there is no JavaScript to load.
- `utils/normalize-path.ts` — path normalisation shared by the two plugins.

Rules:

- Both virtual modules are generated as **strings**, not live JS values — a `vite.config.ts` option can't become a live cross-graph
  reference. Manual `components` overrides must stay file paths, resolved via `this.resolve`, never direct component references.
- `vite-plugin-localess-init.ts` currently ships `token` to both the SSR and client graphs unconditionally — a deliberate, temporary
  exception to the "secret token never reaches the client" rule (see the warning on `vitePluginLocalessInit`'s JSDoc). Don't quietly "fix"
  this by re-adding a `publicToken` split without checking with a maintainer first; a real public/scoped-token mechanism is meant to replace
  it, not a revert.
- Add new tests to the matching `*.test.ts` file, following the existing string-content-assertion style (assert generated code contains
  expected substrings) rather than evaluating the generated code.

## Adding a Utility Function

**1. Create `src/core/utils/<name>.util.ts`:**

```typescript
// Pure function, no side effects, no React imports needed
export function myUtil(input: string): string {
  return input;
}
```

**2. Export from `src/core/utils/index.ts`:**

```typescript
export * from './my-name.util';
```

## Hard Constraints

- **No data fetching in components.** Components accept data as props only. Fetching belongs in Server Components, `getServerSideProps`, or
  the `useLocaless` and `useLocalessContent` hooks.
- **No direct `@localess/cli` imports.** Never import from the cli package.

## Build

```bash
npm run build:react
# or from packages/react/
npm run build
```

Config: `vite.config.mts` (library mode, `preserveModules`, `rollup-preserve-directives` keeps `'use client'` / `'use server'` in the
output). Externals: `react`, `react-dom`, `react/jsx-runtime`, `@localess/client`, `@localess/live-preview`, `@localess/model`,
`@localess/richtext`, `next/cache.js`, `vite`: every `dependencies` and `peerDependencies` entry, so the app loads one copy of each.
`node scripts/pack-smoke-test.mjs` fails a tarball that ships a bundled copy.

The build runs `npm run typecheck` (`tsc --noEmit`, tests included: `tsconfig.json` covers `.ts` and `.tsx`) first: vitest strips types, so
a type error in a test would otherwise pass unnoticed.

Output (ES module `.js` + `.d.ts` for each, [ADR 015](../../docs/decisions/015-esm-only-packages.md)): `dist/index`, `dist/ssr/index`,
`dist/rsc/index`, `dist/vite/index`, plus one chunk per source module under `dist/core/`, `dist/ssr/`, `dist/rsc/`, `dist/vite/`, and
`dist/vite/virtual-modules.d.ts` alone.

Relative imports carry a `.js` extension (`from './client.js'`, `from './utils/index.js'`), which the `NodeNext` tsconfig enforces. Ambient
declarations go in a `.d.ts` file, as `src/vite/virtual-modules.d.ts` does: in a `"type": "module"` package TypeScript treats every `.ts`
file as a module, so a `declare module 'virtual:…'` there would be an augmentation of a module that doesn't exist. A declaration file is
never forced to be a module.
