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

- `core/models/` — every `@localess/client` **type** the package needs, plus the error classes `LocalessApiError` and `LocalessNetworkError`
  (classes, but consumed in type position via `catch`/`instanceof`, so they live with the domain model). `core/models/sync.ts` re-exports
  the sync event types from `@localess/live-preview`, never from the client, whose re-exports of them are deprecated. `core/models/index.ts`
  also re-exports the rich text model types from `@localess/richtext`. `@localess/model` types never pass through here: it holds types only,
  so every file imports them straight from `@localess/model`, and each public entry point (`src/index.ts`, `src/ssr/index.ts`) re-exports
  them all with `export type * from '@localess/model'`. `core/models/options.ts` additionally defines the React-specific `LocalessOptions`
  type (the space, `components`, `fallbackComponent`, `enableSync`, `debug`; no token, which belongs to the client) and
  `AnyLocalessComponent`; `core/models/localess-schema-props.ts` defines `LocalessSchemaProps`, the props contract for registered schema
  components.
- `core/utils/` — every `@localess/client` plain **function** the package needs (`buildAssetQueryString`, `localessCacheTags`,
  `localessTokenProblem`, `localessTokenType`). Not `localessClient` — see below. It is also the only boundary to the **functions** of
  `@localess/live-preview` (ADR 013): `isBrowser`, `isIframe`, `isServer`, `loadLocalessSync`, `localessEditable`, `localessEditableField`,
  `createSyncController`, `applyLiveEdit`, and to the helpers of `@localess/model`: `findLink`, `findReference`, `findAsset`,
  `schemaTypeName`.
- `core/utils/config-message.ts` — `logLocalessConfig`, apart from `core/utils/index.ts`, whose exports are public.
- `core/client.ts` — the module-level state `defineLocaless()` sets (component registry, Visual Editor sync, asset address), and
  `localessClient` for every entry point: the client's own, which also prints how it is configured. The package itself never creates a
  client: the app does, in a file of its own, so a token never comes near the code that renders. Keep the two apart
  (`docs/decisions/001-server-side-only.md`).

Every other file in this package — including the public entry points (`index.ts`, `src/ssr/index.ts`, `src/rsc/index.ts`) — imports the
types/values it needs from `./core/models`, `./core/utils`, or `./core/client` (relative path per file depth) instead. When a new file needs
something from `@localess/client` that none of the three re-exports yet, add it to whichever matches. (`src/vite/` imports nothing from
`@localess/client` directly — the generated `virtual:localess` code imports `defineLocaless` from `@localess/react` as a string.)

The same discipline applies to `@localess/richtext` (ADR 007): **`src/core/richtext.ts` is the only file allowed to import
`@localess/richtext` values** — it hosts the ReactNode walker; `src/core/models/index.ts` re-exports the richtext model **types**
(`LocalessRichTextNode` etc.), and `src/core/components/localess-rich-text.tsx` may take a type-only import. Everything else imports through
`../richtext` or the models barrel.

## Entry Points and Directory Layout

`vite.config.mts` builds four entries. With the types-only `virtual-modules.d.ts`, `package.json`'s `exports` map lists five:

| Entry                                  | Source                          | Contents                                                                                                                                            |
| -------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@localess/react`                      | `src/index.ts`                  | `core/client`, `core/components`, `core/richtext`, `core/utils`, and `core/models` types                                                            |
| `@localess/react/ssr`                  | `src/ssr/index.ts`              | `LocalessServerComponent` / `LocalessServerDocument` (no `data-ll-*` attrs, no sync), the non-sync subset of `core/client`, rich text, utils, types |
| `@localess/react/rsc`                  | `src/rsc/index.ts`              | Everything from `/ssr`, plus `LocalessComponent`, the sync functions, and its own `LocalessDocument`                                                |
| `@localess/react/vite`                 | `src/vite/index.ts`             | `localess()` Vite plugin and its option types                                                                                                       |
| `@localess/react/vite/virtual-modules` | `src/vite/virtual-modules.d.ts` | Ambient `declare module` for `virtual:localess` / `virtual:localess-components`. Types only: its `exports` entry has no `default`                   |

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

import type { Assets, ContentData, Links, References } from '@localess/model';

import { localessEditable } from '../utils/index.js';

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
- Never fetch data inside a component.

**2. Export from `src/core/components/index.ts`:**

```typescript
export * from './my-component.js';
```

**3. Update the agent docs**: the new component, its props and a usage example in the topic file of `packages/react/docs/` it belongs to,
its export in `docs/api-reference.md`, and `AGENTS.md` if it adds a rule or a doc file. `node scripts/verify-agent-docs.mjs react` (after
`npm run build:react`) fails until every export is documented.

## Hooks

The package has none. A fetching hook would need the client, and so the token, in the setup that renders; it would also repeat what the
app's router or data library does (see `docs/vite.md`). For a hook that only follows live edits, build on `localessSyncOnDocument` and
`applyLiveEdit`, and start its file with `'use client'`: `/rsc` and the root entry are imported from Server Components, and Next.js's
webpack build rejects a Server Component graph that imports `useState` or `useEffect` from an unmarked module.

## Extending the Vite Plugin

The Vite plugin lives in `src/vite/`:

- `vite-plugin-localess-components.ts` — `virtual:localess-components`, the component registry and fallback component
  (`generateComponentsModuleCode` builds the module source; `components` and `fallbackComponent` paths are resolved with `this.resolve` and
  throw if missing). Files and `_schema` match by `schemaTypeName`, imported in the generated code from `@localess/react` (ADR 016); its
  tests run the generated module with its imports stubbed.
- `vite-plugin-localess-init.ts` — `virtual:localess`, the generated `defineLocaless()` call (identical on SSR and client graphs), and the
  `LocalessInitOptions` type.
- `vite-plugin-localess-config-message.ts` — prints the configuration in the terminal (`logLocalessConfig` with Vite's logger). The
  generated `defineLocaless()` call passes the internal `__configPrinted`, so it does not print again.
- `localess.ts` — `localess()`, the public entry point combining the three plugins; `componentsDir` has no default (ADR 016). A missing
  `origin` or `spaceId` throws when `virtual:localess` is loaded, not here, so a tool that only loads the Vite config works without them.
- `index.ts` — the `@localess/react/vite` entry (`localess`, `LocalessOptions`).
- `virtual-modules.d.ts` — the `@localess/react/vite/virtual-modules` entry: ambient `declare module` declarations so
  `import 'virtual:localess'` type-checks in consumers (added to their tsconfig `types`). A hand-written declaration file, not a build
  entry: the dts plugin copies it to `dist/vite/` (`copyDtsFiles: true`), and there is no JavaScript to load.
- `utils/normalize-path.ts` — path normalisation shared by the two plugins.

Rules:

- Both virtual modules are generated as **strings**, not live JS values — a `vite.config.ts` option can't become a live cross-graph
  reference. Manual `components` overrides must stay file paths, resolved via `this.resolve`, never direct component references.
- `vite-plugin-localess-init.ts` writes only the options it names (`origin`, `spaceId`, `debug`, `enableSync`) into the generated call,
  which is in the browser bundle: a `token` passed by mistake never gets there, and a test checks it. Never add a token, or an option that
  could hold one.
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
export * from './my-name.util.js';
```

## Hard Constraints

- **No data fetching in components.** Components accept data as props only. Fetching belongs to the app: Server Components, loaders and
  server functions, or, in a browser-only app, its router or data library.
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
