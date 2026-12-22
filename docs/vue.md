# @localess/vue — contributor notes

Vue 3 integration for Localess. Rendering only: the `Localess` plugin (client, component registry, Visual Editor sync state),
`LocalessComponent` / `LocalessDocument`, editable attributes, rich text, and the `@localess/vue/vite` auto-registration plugin. It does not
fetch data for the app. Built with Vite in library mode, two entries, one output file per source module, ESM-only
([ADR 015](decisions/015-esm-only-packages.md)).

**The user-facing reference is not here.** It ships inside the npm package and lives in [`packages/vue/docs/`](../packages/vue/docs),
indexed by [`packages/vue/AGENTS.md`](../packages/vue/AGENTS.md) (ADR 014). Change the API docs there, not in this file, so there is one
copy:

| Topic                                                                                          | File                                                            |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Tokens, the `Localess` plugin and its options, registering components, fetching in the browser | [`setup.md`](../packages/vue/docs/setup.md)                     |
| `LocalessDocument`, `LocalessComponent`, schema components, editor attributes                  | [`components.md`](../packages/vue/docs/components.md)           |
| Server-side fetching with a secret token (Nuxt without the module, Vue SSR)                    | [`ssr.md`](../packages/vue/docs/ssr.md)                         |
| Live editing, drafts, CSP, `useLocalessSync`, `localessSyncOnDocument`                         | [`visual-editor.md`](../packages/vue/docs/visual-editor.md)     |
| `@localess/vue/vite`, the virtual registry, which schema a file serves                         | [`vite-plugin.md`](../packages/vue/docs/vite-plugin.md)         |
| `findLink`, `findReference`, `findAsset`, asset URLs, rich text                                | [`content-helpers.md`](../packages/vue/docs/content-helpers.md) |
| Every export of both entry points                                                              | [`api-reference.md`](../packages/vue/docs/api-reference.md)     |

`node scripts/verify-agent-docs.mjs vue` (after `npm run build:vue`) fails when a link or anchor breaks, a doc file is missing from the
index, the inlined part of `AGENTS.md` goes over 4096 bytes, or an export is not mentioned anywhere in the docs.

`@localess/nuxt` wraps this package (ADR 011); its own docs must stand alone, since a Nuxt user may never install `@localess/vue` directly.
A change to the components, composables or rich text here usually needs a matching line in the Nuxt docs.

## Source layout

| Path                        | What it is                                                                                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`              | The `@localess/vue` entry point                                                                                                                                                                      |
| `src/client.ts`             | Module-level state: the client, the component registry, the fallback component and the sync controller; `localessInit` (called by the plugin), `localessSyncOn*`, and the `localessClient` re-export |
| `src/plugin/`               | The `Localess` plugin and `LOCALESS_INJECTION_KEY`                                                                                                                                                   |
| `src/components/`           | `LocalessComponent`, `LocalessDocument` (`.vue` SFCs) and `LocalessRichText`                                                                                                                         |
| `src/composables/`          | `useLocaless`, `useLocalessSync`, `useLocalessRichText`, `useLocalessRichTextHtml`                                                                                                                   |
| `src/richtext.ts`           | The VNode renderer over `@localess/richtext` (the package's one richtext import)                                                                                                                     |
| `src/models/`, `src/utils/` | The type and function boundaries to the root packages (CLAUDE.md rule 7)                                                                                                                             |
| `src/vite/`                 | `@localess/vue/vite`: the plugin and the `virtual:localess-vue-components` code generator                                                                                                            |

Import boundaries and the step-by-step for adding a composable are in [`packages/vue/CONTRIBUTING.md`](../packages/vue/CONTRIBUTING.md).

## Design decisions

- **The registry is module-level, not injected.** `LocalessComponent` reads it through `getComponent` wherever it renders, so the plugin
  must be installed in server-rendered apps too; `useLocaless()` is the only thing that goes through `inject`.
- **Rendering only.** Server-side fetching is the app's (or `@localess/nuxt`'s): `localessClient` is re-exported so that code never imports
  `@localess/client`. The plugin's token reaches the browser, so it is a Public token by contract.
- **The Vite plugin matches files by schema type name** (ADR 016, [decisions/016-component-folders.md](decisions/016-component-folders.md)).
  `componentsDir` has no default; the generated registry is a `Proxy` that looks every key up through `schemaTypeName`, so `getComponent`
  stays an `Object.hasOwn` lookup. Only the default export of a `.vue` file is read. The plugin never sees a token and has no SSR branch or
  fallback option, unlike `@localess/react/vite`'s `fallbackComponentPath`: the app passes `fallbackComponent` to the `Localess` plugin
  itself.
- **`LocalessDocument` re-subscribes when `document.id` changes**, because Nuxt reuses the page component across client-side navigations.
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md)), which replaced the `SKILL.md` of
  4.x.
