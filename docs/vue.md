# @localess/vue — contributor notes

Vue 3 integration for Localess. Rendering: `defineLocaless()` (component registry, Visual Editor sync state, asset addresses),
`LocalessComponent` / `LocalessDocument`, editable attributes, rich text, and the `@localess/vue/vite` auto-registration plugin. The app
fetches, with the `localessClient()` it exports. Built with Vite in library mode, two entries, one output file per source module, ESM-only
([ADR 015](decisions/015-esm-only-packages.md)).

**The user-facing reference is not here.** It ships inside the npm package and lives in [`packages/vue/docs/`](../packages/vue/docs),
indexed by [`packages/vue/AGENTS.md`](../packages/vue/AGENTS.md) (ADR 014). Change the API docs there, not in this file, so there is one
copy:

| Topic                                                                                                    | File                                                            |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Vue with Vite: SSR and SSG by hand, SPA                                                                  | [`vite.md`](../packages/vue/docs/vite.md)                       |
| Nuxt, with or without the module                                                                         | [`nuxt.md`](../packages/vue/docs/nuxt.md)                       |
| `defineLocaless()` and `localessClient()`, tokens, registering components, slugs, locales, missing pages | [`setup.md`](../packages/vue/docs/setup.md)                     |
| `LocalessDocument`, `LocalessComponent`, schema components, editor attributes                            | [`components.md`](../packages/vue/docs/components.md)           |
| Live editing, drafts, CSP, `useLocalessSync`, `localessSyncOnDocument`                                   | [`visual-editor.md`](../packages/vue/docs/visual-editor.md)     |
| `@localess/vue/vite`: components from a folder, the setup call, which schema a file serves               | [`vite-plugin.md`](../packages/vue/docs/vite-plugin.md)         |
| `findLink`, `findReference`, `findAsset`, asset URLs, rich text                                          | [`content-helpers.md`](../packages/vue/docs/content-helpers.md) |
| Every export of both entry points                                                                        | [`api-reference.md`](../packages/vue/docs/api-reference.md)     |

`node scripts/verify-agent-docs.mjs vue` (after `npm run build:vue`) fails when a link or anchor breaks, a doc file is missing from the
index, the inlined part of `AGENTS.md` goes over 4096 bytes, or an export is not mentioned anywhere in the docs.

`@localess/nuxt` wraps this package (ADR 011); its own docs must stand alone, since a Nuxt user may never install `@localess/vue` directly.
A change to the components, composables or rich text here usually needs a matching line in the Nuxt docs.

## Source layout

| Path                        | What it is                                                                                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`              | The `@localess/vue` entry point                                                                                                                                                       |
| `src/client.ts`             | Module-level state: the component registry, the fallback component, the sync controller and the asset address; `defineLocaless`, `localessClient`, `resolveAsset*`, `localessSyncOn*` |
| `src/components/`           | `LocalessComponent`, `LocalessDocument` (`.vue` SFCs) and `LocalessRichText`                                                                                                          |
| `src/composables/`          | `useLocalessSync`, `useLocalessRichText`, `useLocalessRichTextHtml`                                                                                                                   |
| `src/richtext.ts`           | The VNode renderer over `@localess/richtext` (the package's one richtext import)                                                                                                      |
| `src/models/`, `src/utils/` | The type and function boundaries to the root packages (CLAUDE.md rule 7)                                                                                                              |
| `src/vite/`                 | `@localess/vue/vite`: the plugin and the `virtual:localess*` modules it generates, as in `@localess/react/vite`                                                                       |

Import boundaries and the step-by-step for adding a composable are in [`packages/vue/CONTRIBUTING.md`](../packages/vue/CONTRIBUTING.md).

## Design decisions

- **The setup and the client are two calls, and there is no Vue plugin** (since 5.0.0). `defineLocaless()` runs in the browser, so it takes
  no token; `localessClient()` belongs in a server-only file, or in a browser-only app in the browser with a Public token. Nothing goes
  through `inject`: `LocalessComponent` and `resolveAsset()` read module-level state, so `defineLocaless()` must run in server-rendered apps
  too. The same names as in React and Svelte; a Vue plugin would only have wrapped the call
  ([roadmap/browser-token-split.md](roadmap/browser-token-split.md)).
- **The Vite plugin matches files by schema type name** (ADR 016, [decisions/016-component-folders.md](decisions/016-component-folders.md)).
  `componentsDir` has no default; the generated registry is a `Proxy` that looks every key up through `schemaTypeName`, so `getComponent`
  stays an `Object.hasOwn` lookup. Only the default export of a `.vue` file is read.
- **The Vite plugin is `@localess/react/vite`'s, for `.vue` files:** the same options, `virtual:localess` for the setup call, and the
  configuration printed in the terminal. It never sees a token. Change both together.
- **`LocalessDocument` re-subscribes when `document.id` changes**, because Nuxt reuses the page component across client-side navigations.
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md)), which replaced the `SKILL.md` of
  4.x.
