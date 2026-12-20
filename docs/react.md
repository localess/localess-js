# @localess/react — contributor notes

React integration layer for Localess. Builds on `@localess/client` and adds a component registry,
Visual Editor sync, rich text rendering, and asset resolution.

**The user-facing reference is not here.** It ships inside the npm package and lives in
[`packages/react/docs/`](../packages/react/docs), indexed by
[`packages/react/AGENTS.md`](../packages/react/AGENTS.md) (ADR 014). Change the API docs there, not in
this file, so there is one copy:

| Topic | File |
|---|---|
| Which entry point (`.`, `/ssr`, `/rsc`, `/vite`) and what each leaves out | [`entry-points.md`](../packages/react/docs/entry-points.md) |
| Tokens, `localessInit()`, the registry, generated types, the client, Next.js App Router | [`setup.md`](../packages/react/docs/setup.md) |
| `LocalessComponent`, `LocalessDocument`, `useLocaless`, schema components, editor attributes | [`components.md`](../packages/react/docs/components.md) |
| Live editing, how `/rsc` live sync works, patterns A/B/C, sync functions | [`visual-editor.md`](../packages/react/docs/visual-editor.md) |
| `/ssr`, live editing on a static export, prerendering with two clients | [`prerendering.md`](../packages/react/docs/prerendering.md) |
| `@localess/react/vite`, auto-registration, `componentNaming` | [`vite-plugin.md`](../packages/react/docs/vite-plugin.md) |
| `findLink`, rich text, asset URLs | [`content-helpers.md`](../packages/react/docs/content-helpers.md) |
| Every export of every entry point | [`api-reference.md`](../packages/react/docs/api-reference.md) |

`node scripts/verify-agent-docs.mjs react` (after `npm run build:react`) fails when a link or anchor
breaks, a doc file is missing from the index, the inlined part of `AGENTS.md` goes over 4096 bytes, or
an export is not mentioned anywhere in the docs.

## Source layout

| Path | What it is |
|---|---|
| `src/index.ts` | The default entry point (client-rendered apps) |
| `src/ssr/` | `/ssr`: renderers with no editor attributes and no sync; re-exports `localessClient` for build scripts |
| `src/rsc/` | `/rsc`: the Server Component `LocalessDocument`, its `'use client'` listener, the live-edit Server Action and its in-process cache |
| `src/vite/` | `/vite`: the plugin and the `virtual:localess-*` modules it generates |
| `src/core/` | Shared by every entry point: the module-level client and registry (`client.ts`), components, hooks, models, rich text, utils |

Import boundaries (CLAUDE.md rule 7) and the step-by-step for adding a component or hook are in
[`packages/react/CONTRIBUTING.md`](../packages/react/CONTRIBUTING.md).

## Design decisions

- **Every entry point shares one module-level state** (`src/core/client.ts`): within one module graph,
  `localessInit` from any entry point and `getLocalessClient` from any other read the same client. Next.js
  bundles Server and Client Components into separate graphs, which is why a `'use client'` file that
  uses hooks or sync functions needs its own `localessInit()`.
- **`/rsc` live editing re-renders on the server** through a Server Action and `revalidatePath`, so no
  component registry ships to the browser. The action accepts only ids this server rendered with sync
  on; the cache is one-shot per render. See the security paragraph in `visual-editor.md`.
- **`componentNaming` is a Vite plugin option only** (ADR 012,
  [decisions/012-component-naming-strategies.md](decisions/012-component-naming-strategies.md)). With a
  hand-written `components` map you choose the keys. Under a non-`exact` strategy the generated
  `virtual:localess-components` registry resolves keys through the strategy itself; under `exact` it
  emits a plain object with no wrapper. The plugin serializes its options, so it takes strategy names
  only, no custom function.
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md));
  `SKILL.md` is a redirect until 6.0.0.
