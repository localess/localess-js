# @localess/svelte — contributor notes

Svelte 5 integration for Localess. Rendering only: `defineLocaless()` (client, component registry, Visual Editor sync state, Svelte
context), `LocalessComponent` / `LocalessDocument`, the `localessEditable` and `localessEditableField` attribute helpers, the `localessSync`
store, and rich text. It does not fetch data for the app. ESM only, built with `svelte-package` and gated by `svelte-check`. Peer
dependency: Svelte `^5.0.0`.

**The user-facing reference is not here.** It ships inside the npm package and lives in [`packages/svelte/docs/`](../packages/svelte/docs),
indexed by [`packages/svelte/AGENTS.md`](../packages/svelte/AGENTS.md) (ADR 014). Change the API docs there, not in this file, so there is
one copy:

| Topic                                                                                | File                                                               |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Tokens, `defineLocaless()` and its options, registering components, `getLocaless()`  | [`setup.md`](../packages/svelte/docs/setup.md)                     |
| Fetching in SvelteKit's `load`, prerendering, fetching in the browser, missing pages | [`fetching.md`](../packages/svelte/docs/fetching.md)               |
| `LocalessDocument`, `LocalessComponent`, schema components, editor attributes        | [`components.md`](../packages/svelte/docs/components.md)           |
| Live editing, drafts, CSP, `localessSync`, `localessSyncOnDocument`                  | [`visual-editor.md`](../packages/svelte/docs/visual-editor.md)     |
| `findLink`, `findReference`, `findAsset`, asset URLs, rich text                      | [`content-helpers.md`](../packages/svelte/docs/content-helpers.md) |
| Every export                                                                         | [`api-reference.md`](../packages/svelte/docs/api-reference.md)     |

`node scripts/verify-agent-docs.mjs svelte` (after `npm run build:svelte`) fails when a link or anchor breaks, a doc file is missing from
the index, the inlined part of `AGENTS.md` goes over 4096 bytes, or an export is not mentioned anywhere in the docs.

## Source layout

| Path                                | What it is                                                                                                                                                                               |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/index.ts`                  | The `@localess/svelte` entry point                                                                                                                                                       |
| `src/lib/client.ts`                 | Module-level state: the client, the component registry, the fallback component and the sync controller; the core `defineLocaless`, `localessSyncOn*`, and the `localessClient` re-export |
| `src/lib/localess-context.ts`       | The public `defineLocaless()` (the core one plus `setContext`) and `getLocaless()`                                                                                                       |
| `src/lib/components/`               | `LocalessComponent`, `LocalessDocument`, `LocalessRichText` (the package's one richtext import)                                                                                          |
| `src/lib/stores/`                   | The `localessSync` store                                                                                                                                                                 |
| `src/lib/models/`, `src/lib/utils/` | The type and function boundaries to the root packages (CLAUDE.md rule 7)                                                                                                                 |
| `src/routes/`, `src/app.html`       | The SvelteKit dev shell for `npm run dev`; not shipped                                                                                                                                   |
| `src/lib/__fixtures__/`             | Test harness components; left out of the tarball by `files`                                                                                                                              |

Import boundaries, the package layout and the step-by-step for adding a store are in
[`packages/svelte/CONTRIBUTING.md`](../packages/svelte/CONTRIBUTING.md).

## Design decisions

- **No Vite plugin.** `defineLocaless()` calls `setContext`, which works only while a component initializes, and a virtual module's code
  runs before the importing component's does. A plugin like `@localess/react/vite` was tried and removed; components are listed in
  `defineLocaless()`.
- **Registry module-level, client also in context.** `LocalessComponent` reads the registry through `getComponent` wherever it renders, so
  `defineLocaless()` must run in server-rendered apps too; `getLocaless()` reads the client from context. `client.ts` is a hand-kept near
  copy of `@localess/vue`'s: fix a bug in both (ADR 005 forbids a shared package).
- **`LocalessComponent` passes `data-ll-id` and `data-ll-schema` to the registered component as props**, which Svelte never puts on an
  element by itself; schema components spread `{...localessEditable(data)}` on their root instead. The docs say so in the rules of
  `AGENTS.md`.
- **`localessEditable` and `localessEditableField` are spread, not actions.** An action runs only in the browser, so until 5.0.0, when
  `localessEditable` was one, server-rendered and prerendered blocks had no `data-ll-id` or `data-ll-schema` until the page hydrated. A
  spread renders on the server, and Svelte re-evaluates it when the block changes. `svelte-kit-ssg`'s page checks catch a regression.
- **`LocalessDocument` starts again from `document` when it changes**, because SvelteKit reuses the page component across client-side
  navigations, and re-subscribes to its own document's edits.
- **Rich text renders as Svelte elements, not `{@html}`** (since 5.0.0), so `components` takes Svelte components with state, events and
  context, which an HTML string cannot hold. `buildRichTextTree` from `@localess/richtext` decides what to render; the component only walks
  it.
- **Rendering only.** Server-side fetching is the app's: `localessClient` is re-exported so that code never imports `@localess/client`.
  `defineLocaless()`'s token reaches the browser, so the docs put a Public token there; splitting the setup from the client is on the
  roadmap ([roadmap/browser-token-split.md](roadmap/browser-token-split.md)).
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md)), which replaced the `SKILL.md` of
  4.x.
