# @localess/svelte — contributor notes

Svelte 5 integration for Localess. `defineLocaless()` sets up rendering (component registry, Visual Editor sync, asset addresses) and
`localessClient()` creates the client that fetches; `LocalessComponent` / `LocalessDocument`, the `localessEditable` and
`localessEditableField` attribute helpers, the `localessSync` store, and rich text. It does not fetch data for the app. ESM only, built with
`svelte-package` and gated by `svelte-check`. Peer dependency: Svelte `^5.0.0`.

**The user-facing reference is not here.** It ships inside the npm package and lives in [`packages/svelte/docs/`](../packages/svelte/docs),
indexed by [`packages/svelte/AGENTS.md`](../packages/svelte/AGENTS.md) (ADR 014). Change the API docs there, not in this file, so there is
one copy:

| Topic                                                                                         | File                                                               |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `defineLocaless()`, `localessClient()`, tokens, environment variables, registering components | [`setup.md`](../packages/svelte/docs/setup.md)                     |
| `@localess/svelte/vite`: components from a folder, the setup call                             | [`vite-plugin.md`](../packages/svelte/docs/vite-plugin.md)         |
| SvelteKit: SSR, SSG and SPA, each with a complete example                                     | [`sveltekit.md`](../packages/svelte/docs/sveltekit.md)             |
| Plain Svelte with Vite: SPA                                                                   | [`vite.md`](../packages/svelte/docs/vite.md)                       |
| Slugs, locales, missing pages, fetch parameters                                               | [`fetching.md`](../packages/svelte/docs/fetching.md)               |
| `LocalessDocument`, `LocalessComponent`, schema components, editor attributes                 | [`components.md`](../packages/svelte/docs/components.md)           |
| Live editing, drafts, CSP, `localessSync`, `localessSyncOnDocument`                           | [`visual-editor.md`](../packages/svelte/docs/visual-editor.md)     |
| `findLink`, `findReference`, `findAsset`, asset URLs, rich text                               | [`content-helpers.md`](../packages/svelte/docs/content-helpers.md) |
| Every export                                                                                  | [`api-reference.md`](../packages/svelte/docs/api-reference.md)     |

`node scripts/verify-agent-docs.mjs svelte` (after `npm run build:svelte`) fails when a link or anchor breaks, a doc file is missing from
the index, the inlined part of `AGENTS.md` goes over 4096 bytes, or an export is not mentioned anywhere in the docs.

## Source layout

| Path                                | What it is                                                                                                                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/index.ts`                  | The `@localess/svelte` entry point                                                                                                                                                    |
| `src/lib/client.ts`                 | Module-level state: the component registry, the fallback component, the sync controller and the asset address; `defineLocaless`, `localessClient`, `resolveAsset*`, `localessSyncOn*` |
| `src/lib/components/`               | `LocalessComponent`, `LocalessDocument`, `LocalessRichText` (the package's one richtext import)                                                                                       |
| `src/lib/stores/`                   | The `localessSync` store                                                                                                                                                              |
| `src/lib/vite/`                     | `@localess/svelte/vite`: the plugin and the `virtual:localess*` modules it generates                                                                                                  |
| `src/lib/models/`, `src/lib/utils/` | The type and function boundaries to the root packages (CLAUDE.md rule 7)                                                                                                              |
| `src/routes/`, `src/app.html`       | The SvelteKit dev shell for `npm run dev`; not shipped                                                                                                                                |
| `src/lib/__fixtures__/`             | Test harness components; left out of the tarball by `files`                                                                                                                           |

Import boundaries, the package layout and the step-by-step for adding a store are in
[`packages/svelte/CONTRIBUTING.md`](../packages/svelte/CONTRIBUTING.md).

## Design decisions

- **The Vite plugin is the one of `@localess/react/vite` and `@localess/vue/vite`, for `.svelte` files** (since 5.0.0): the same options,
  `virtual:localess` for the setup call, and the configuration printed in the terminal. A missing `origin` or `spaceId` fails when
  `virtual:localess` is loaded, because `svelte-kit sync` loads the Vite config on install. Its values are fixed in the build;
  `defineLocaless()` stays the way to read them when the server starts, so one build can serve the public site and the preview.
- **The setup and the client are two calls, and nothing is in Svelte context** (since 5.0.0). The root layout runs in the browser, so
  `defineLocaless()` takes no token; `localessClient()` belongs in `src/lib/server/`. `LocalessComponent` reads the registry from
  module-level state wherever it renders, so `defineLocaless()` must run in server-rendered apps too. `client.ts` is a hand-kept counterpart
  of `@localess/react`'s and `@localess/vue`'s: fix a bug in all (ADR 005 forbids a shared package).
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
- **Components never fetch.** The app does, with `localessClient`, exported here so that code never imports `@localess/client`
  ([roadmap/browser-token-split.md](roadmap/browser-token-split.md)).
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md)), which replaced the `SKILL.md` of
  4.x.
