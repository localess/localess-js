# @localess/react — contributor notes

React integration layer for Localess. Builds on `@localess/client` and adds a component registry, Visual Editor sync, rich text rendering,
and asset resolution. Built with Vite in library mode, four entries and a types-only one, one output file per source module, ESM-only
([ADR 015](decisions/015-esm-only-packages.md)).

**The user-facing reference is not here.** It ships inside the npm package and lives in [`packages/react/docs/`](../packages/react/docs),
indexed by [`packages/react/AGENTS.md`](../packages/react/AGENTS.md) (ADR 014). Change the API docs there, not in this file, so there is one
copy:

| Topic                                                                                                    | File                                                              |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Next.js: SSR with `/rsc`, caching and revalidating; SSG with `output: 'export'`, live editing on it; SPA | [`nextjs.md`](../packages/react/docs/nextjs.md)                   |
| React Router and Remix Vite: SSR, SSG, SPA                                                               | [`react-router.md`](../packages/react/docs/react-router.md)       |
| TanStack Start: SSR, SSG, SPA                                                                            | [`tanstack-start.md`](../packages/react/docs/tanstack-start.md)   |
| React with Vite (SPA): router loader, TanStack Query, SWR, `useEffect`                                   | [`vite.md`](../packages/react/docs/vite.md)                       |
| Tokens, `defineLocaless()` and `localessClient()`, the registry, generated types, the client, routing    | [`setup.md`](../packages/react/docs/setup.md)                     |
| Which entry point (`.`, `/ssr`, `/rsc`, `/vite`) and what each leaves out                                | [`entry-points.md`](../packages/react/docs/entry-points.md)       |
| `LocalessComponent`, `LocalessDocument`, schema components, editor attributes                            | [`components.md`](../packages/react/docs/components.md)           |
| Live editing, how `/rsc` live sync works, patterns A/B, sync functions                                   | [`visual-editor.md`](../packages/react/docs/visual-editor.md)     |
| `@localess/react/vite`, components from a folder, `fallbackComponent`                                    | [`vite-plugin.md`](../packages/react/docs/vite-plugin.md)         |
| `findLink`, `findReference`, `findAsset`, rich text, asset URLs                                          | [`content-helpers.md`](../packages/react/docs/content-helpers.md) |
| Every export of every entry point                                                                        | [`api-reference.md`](../packages/react/docs/api-reference.md)     |

The docs are organised by framework first, then by kind of app: SSR, SSG, SPA. A page for one framework holds complete examples for each
kind; what all frameworks share stays in the other files, linked from there. Don't repeat an option table in a framework's page.

`node scripts/verify-agent-docs.mjs react` (after `npm run build:react`) fails when a link or anchor breaks, a doc file is missing from the
index, the inlined part of `AGENTS.md` goes over 4096 bytes, or an export is not mentioned anywhere in the docs.

## Source layout

| Path           | What it is                                                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts` | The default entry point (client-rendered apps)                                                                                     |
| `src/ssr/`     | `/ssr`: renderers with no editor attributes and no sync                                                                            |
| `src/rsc/`     | `/rsc`: the Server Component `LocalessDocument`, its `'use client'` listener, the live-edit Server Action and its in-process cache |
| `src/vite/`    | `/vite`: the plugin and the `virtual:localess-*` modules it generates                                                              |
| `src/core/`    | Shared by every entry point: the module-level registry and sync state (`client.ts`), components, models, rich text, utils          |

Import boundaries (CLAUDE.md rule 7) and the step-by-step for adding a component are in
[`packages/react/CONTRIBUTING.md`](../packages/react/CONTRIBUTING.md).

## Design decisions

- **Setting up rendering and fetching are two calls.** `defineLocaless()` sets the components, live editing and the asset address; it takes
  no token and returns nothing. `localessClient()` returns the client that fetches, which the app keeps in a file of its own. The first runs
  wherever blocks render, the browser included; the second only where the app fetches, so an app that fetches on the server ships no token.
  Through 4.x one call did both, and its token reached the browser with the components.
- **No fetching hook.** `useLocaless` was removed in 5.0.0: it needed the client in the rendering setup, and a router loader, TanStack Query
  or SWR does the job better.
- **Every entry point shares one module-level state** (`src/core/client.ts`) within one module graph. Next.js bundles Server and Client
  Components into separate graphs, which is why a `'use client'` file that renders the client-side `LocalessDocument` or uses sync functions
  needs its own `defineLocaless()`.
- **A module that imports a client-only React API carries `'use client'`** (the client-side `LocalessDocument`, the `/rsc` listener), and no
  other does. Next.js's webpack build rejects a Server Component graph that imports `useState` or `useEffect` from an unmarked module, even
  unused; Turbopack doesn't check. `src/client-directives.test.ts` enforces it.
- **`/rsc` live editing re-renders on the server** through a Server Action and `revalidatePath`, so no component registry ships to the
  browser. The action accepts only ids this server rendered with sync on; the cache is one-shot per render. See the security paragraph in
  `visual-editor.md`.
- **Live edits go through `applyLiveEdit`** of `@localess/live-preview` in both `LocalessDocument` components, so a new link, reference or
  image resolves before a save.
- **The Vite plugin matches a component file to a schema by schema type name** (`schemaTypeName` from `@localess/model`;
  [ADR 016](decisions/016-component-folders.md), superseding ADR 012's `componentNaming` for it). `componentsDir` has no default,
  `components` entries always win, and the generated `virtual:localess-components` registry is a `Proxy` that looks `data._schema` up
  through the same function, so the core's plain `Object.hasOwn` lookup is unchanged. A hand-written `components` map passed to
  `defineLocaless()` keeps exact keys.
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md)), which replaced the `SKILL.md` of
  4.x.
