# ADR 016 — Component folders: opt-in, matched by schema type name

**Status:** Accepted. Implemented in `@localess/react`, `@localess/vue`, `@localess/svelte`, `@localess/nuxt` and `@localess/astro`.
**Date:** 2026-12-21 **Applies to:** `@localess/react`, `@localess/vue`, `@localess/svelte`, `@localess/nuxt`, `@localess/astro`,
`@localess/model` **Supersedes:** [ADR 012](012-component-naming-strategies.md) for the packages that register components from a folder

## Context

Four packages register a schema's component from a folder (`componentsDir`). A review in 5.0.0 found:

- **The default folder was too wide.** React, Vue and Astro read all of `src`, registering routes, pages, layouts, `App.vue`, and test and
  story files. React Router keeps its code in `app/`, so there the default registered nothing. Nuxt's default, `~/components/localess`, sits
  inside Nuxt's own `components/` folder, so Nuxt registered each schema component a second time, under a global name that can replace the
  SDK's own: a schema file `RichText.vue` replaced `LocalessRichText` app-wide, silently.
- **Matching needed configuration for the common case.** Keys were file names verbatim (ADR 012), so `page.tsx` served only a schema named
  `page`. Every Vite playground set `componentNaming: 'camelCase'` to serve `Page` from `page.tsx`.
- **Frameworks disagree on names and exports.** React has no file naming rule and uses default and named exports alike; Vue's style guide
  allows PascalCase or kebab-case file names and an SFC is always a default export; Nuxt names components from their path and adds mode
  suffixes (`.client.vue`); an Astro component is always a default export, and one rendered through a variable cannot hydrate.

Localess already has one name per schema: the name it gives the schema's types and components, its id in words that each start upper case
(`hero-banner`, `hero_banner`, `heroBanner` and `HeroBanner` all take `HeroBanner`). Localess refuses two ids with one name, so the name
identifies a schema in its space. The CLI names generated types with it.

## Decision

1. **`componentsDir` has no default.** Unset, no folder is read; the app names the folder.
2. **`components` always wins.** A hand-written entry is never replaced by a file found in the folder; such a file is skipped silently.
   Paths in `components`, and in `fallbackComponent`, are relative to `componentsDir`, or to the project root without one. A path that does
   not resolve fails the build.
3. **A file and a schema match by schema type name.** `schemaTypeName` in `@localess/model` gives it; the registry keys files and
   `components` entries by it, and looks `data._schema` up through it. Any file naming convention works without configuration:
   `hero-banner.tsx` and `HeroBanner.tsx` both serve `hero-banner` and `HeroBanner`. **`componentNaming` is removed** from the
   folder-scanning integrations. A hand-written registry passed to `defineLocaless()` keeps exact keys, as before.
4. **Each framework's conventions decide which files count and which export is the component:**

   | Package                 | Files            | Skipped                                                   | Export                                                      |
   | ----------------------- | ---------------- | --------------------------------------------------------- | ----------------------------------------------------------- |
   | `@localess/react/vite`  | `*.tsx`, `*.jsx` | `*.test.*`, `*.spec.*`, `*.stories.*`                     | default, else the one named after the schema; neither fails |
   | `@localess/vue/vite`    | `*.vue`          | `*.story.vue` (Histoire)                                  | default (an SFC has no other)                               |
   | `@localess/svelte/vite` | `*.svelte`       | `*.stories.svelte`                                        | default (a Svelte component has no other)                   |
   | `@localess/nuxt`        | `*.vue`          | what Nuxt's `ignore` skips (`isIgnored()`), `*.story.vue` | default                                                     |
   | `@localess/astro`       | `*.astro`        | none                                                      | default                                                     |

   Nuxt also drops `.client`, `.server` and `.global` from a file's name, as Nuxt does; wraps a `.client.vue` component with
   `createClientOnly`, as Nuxt's own loader does; warns about `.server.vue` and `.island.vue` (islands) and does not register them; resolves
   `componentsDir` with Nuxt's aliases (`~`, `@`, `~~`) and from `rootDir`; and removes the folder's files from Nuxt's own component
   auto-imports, so a schema component never takes a global name. Astro leaves framework components (React, Vue) out of the folder: a
   component rendered through a variable cannot take a `client:*` directive.

5. **One fallback option, `fallbackComponent`,** a path like a `components` entry, exported apart from the registry so no schema id can
   reach it. Astro's `enableFallbackComponent` and `customFallbackComponent` become `fallbackComponent: true | '<path>'`. _Update
   (2026-12-22):_ `true` and the package's `FallbackComponent.astro` are removed before 5.0.0: it showed the default message in a box, and
   no other package has one. The option is a path where the setup is a config file (`@localess/react/vite`, `@localess/nuxt`,
   `@localess/astro`) and the component itself where it is app code (`defineLocaless()`, Vue's plugin, Angular's
   `withLocalessComponents()`), as `components` is. Everywhere `false` renders nothing for such a block and logs no warning: a site chooses
   to hide it, so nothing overrides the choice, not even the Visual Editor. _Update (2026-12-23):_ `@localess/vue/vite` takes the option as
   a path too, as it now generates the `defineLocaless()` call, like `@localess/react/vite`. `@localess/svelte/vite` was added the same way.

## Consequences

- **Breaking, in 5.0.0:** an app relying on the `src` (or Nuxt's `~/components/localess`) default sets `componentsDir`; an app setting
  `componentNaming` removes it, and keeps working unless two of its files now take one name. A file with only a named export that is not
  named after its schema fails the build with a message naming it.
- Collisions (two files, or two `components` entries, taking one name) keep ADR 012's rule: the first in path order is kept and a warning
  names both.
- `normalizeComponentKey`, `ComponentNamingStrategy` and `ComponentNaming` are removed from `@localess/vue` and `@localess/react` (with
  React's `createComponentIndex` and `formatComponentKeyCollisions`): a hand-written registry keeps the keys its author chose, and code that
  needs a schema's name uses `schemaTypeName`. With `@localess/astro` moved over too, nothing used them, and `@localess/client`'s
  `component-naming.ts`, which defined them, is removed.
- `schemaTypeName` keeps the case inside a word (`HTMLBlock` stays `HTMLBlock`), as Localess does, so `HTMLBlock.tsx` serves the schema
  `HTMLBlock`, not `html-block` (`HtmlBlock`).

## Alternatives rejected

- **Keep `componentNaming` with a better default.** Every strategy but `exact` already ignored case and separators; the schema type name
  does the same without an option, and is the name Localess and the CLI already use.
- **Keep a default folder, narrower.** Any default guesses a project layout (`src/` or `app/`, inside or outside Nuxt's `components/`); a
  missing folder then registers nothing without a message.
- **Treat React and Vue components in Astro's folder too.** They would render without hydration, which is surprising; an `.astro` wrapper
  that imports them with `client:*` is the supported way.
