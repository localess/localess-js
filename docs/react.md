# @localess/react — contributor notes

React integration layer for Localess. Builds on `@localess/client` and adds a component registry, Visual Editor sync, rich text rendering,
and asset resolution. Built with Vite in library mode, five entries, one output file per source module, ESM-only
([ADR 015](decisions/015-esm-only-packages.md)).

**The user-facing reference is not here.** It ships inside the npm package and lives in [`packages/react/docs/`](../packages/react/docs),
indexed by [`packages/react/AGENTS.md`](../packages/react/AGENTS.md) (ADR 014). Change the API docs there, not in this file, so there is one
copy:

| Topic                                                                                                              | File                                                              |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Which entry point (`.`, `/ssr`, `/rsc`, `/vite`) and what each leaves out                                          | [`entry-points.md`](../packages/react/docs/entry-points.md)       |
| Tokens, `localessInit()`, the registry, generated types, the client, Next.js App Router                            | [`setup.md`](../packages/react/docs/setup.md)                     |
| `LocalessComponent`, `LocalessDocument`, `useLocaless`, `useLocalessContent`, schema components, editor attributes | [`components.md`](../packages/react/docs/components.md)           |
| Live editing, how `/rsc` live sync works, patterns A/B/C, sync functions                                           | [`visual-editor.md`](../packages/react/docs/visual-editor.md)     |
| `/ssr`, live editing on a static export, prerendering with two clients                                             | [`prerendering.md`](../packages/react/docs/prerendering.md)       |
| `@localess/react/vite`, components from a folder, `fallbackComponentPath`                                          | [`vite-plugin.md`](../packages/react/docs/vite-plugin.md)         |
| `findLink`, `findReference`, `findAsset`, rich text, asset URLs                                                    | [`content-helpers.md`](../packages/react/docs/content-helpers.md) |
| Every export of every entry point                                                                                  | [`api-reference.md`](../packages/react/docs/api-reference.md)     |

`node scripts/verify-agent-docs.mjs react` (after `npm run build:react`) fails when a link or anchor breaks, a doc file is missing from the
index, the inlined part of `AGENTS.md` goes over 4096 bytes, or an export is not mentioned anywhere in the docs.

## Source layout

| Path           | What it is                                                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts` | The default entry point (client-rendered apps)                                                                                     |
| `src/ssr/`     | `/ssr`: renderers with no editor attributes and no sync; re-exports `localessClient` for build scripts                             |
| `src/rsc/`     | `/rsc`: the Server Component `LocalessDocument`, its `'use client'` listener, the live-edit Server Action and its in-process cache |
| `src/vite/`    | `/vite`: the plugin and the `virtual:localess-*` modules it generates                                                              |
| `src/core/`    | Shared by every entry point: the module-level client and registry (`client.ts`), components, hooks, models, rich text, utils       |

Import boundaries (CLAUDE.md rule 7) and the step-by-step for adding a component or hook are in
[`packages/react/CONTRIBUTING.md`](../packages/react/CONTRIBUTING.md).

## Design decisions

- **Every entry point shares one module-level state** (`src/core/client.ts`): within one module graph, `localessInit` from any entry point
  and `getLocalessClient` from any other read the same client. Next.js bundles Server and Client Components into separate graphs, which is
  why a `'use client'` file that uses hooks or sync functions needs its own `localessInit()`.
- **A module that imports a client-only React API carries `'use client'`** (`use-localess.ts`, the client-side `LocalessDocument`, the
  `/rsc` listener), and no other does. Next.js's webpack build rejects a Server Component graph that imports `useState` or `useEffect` from
  an unmarked module, even unused; Turbopack doesn't check. `src/client-directives.test.ts` enforces it.
- **`/rsc` live editing re-renders on the server** through a Server Action and `revalidatePath`, so no component registry ships to the
  browser. The action accepts only ids this server rendered with sync on; the cache is one-shot per render. See the security paragraph in
  `visual-editor.md`.
- **Live edits go through `applyLiveEdit`** of `@localess/live-preview` in the client `LocalessDocument`, `useLocalessContent` and the
  `/rsc` `LocalessDocument`, so a new link, reference or image resolves before a save.
- **The Vite plugin matches a component file to a schema by schema type name** (`schemaTypeName` from `@localess/model`;
  [ADR 016](decisions/016-component-folders.md), superseding ADR 012's `componentNaming` for it). `componentsDir` has no default,
  `components` entries always win, and the generated `virtual:localess-components` registry is a `Proxy` that looks `data._schema` up
  through the same function, so the core's plain `Object.hasOwn` lookup is unchanged. A hand-written `components` map passed to
  `localessInit()` keeps exact keys.
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md)), which replaced the `SKILL.md` of
  4.x.
