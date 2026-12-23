# `@localess/svelte/vite`: components from a folder, and the setup call

The plugin builds the component registry from your files and generates the `defineLocaless()` call, so the root layout only imports it. It
works as `@localess/react/vite` and `@localess/vue/vite` do, in SvelteKit and in a plain Svelte app built with Vite.

It sets up rendering, not fetching, so it takes no token: what it generates is in the browser bundle, where every visitor can read it. Fetch
with a client of your own, in `src/lib/server/` (`docs/setup.md`).

## The plugin, or `defineLocaless()` by hand

|                                               | The plugin                               | `defineLocaless()` in the layout                           |
| --------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------- |
| Components                                    | every file of a folder                   | imported and listed one by one                             |
| `origin`, `spaceId`, `enableSync`             | fixed when you build                     | may be read when the server starts, from `$app/env/public` |
| One build for the public site and the preview | no: build each with its own `enableSync` | yes                                                        |

Use one of them, not both: the later call replaces the settings of the earlier one.

## Setup

```typescript
// vite.config.ts
import { localess } from '@localess/svelte/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Vite does not put .env values into process.env while it loads this file.
  const env = loadEnv(mode, '.', 'LOCALESS_');
  return {
    plugins: [
      localess({
        origin: env.LOCALESS_ORIGIN,
        spaceId: env.LOCALESS_SPACE_ID,
        enableSync: env.LOCALESS_PREVIEW === 'true', // only in the build for the deployment editors use
        componentsDir: 'src/lib/components/localess',
        components: { HeroSection: 'overrides/Hero.svelte' }, // optional
        fallbackComponent: 'Fallback.svelte', // optional
      }),
      sveltekit(), // with your adapter and options
    ],
  };
});
```

Import the generated module in the root layout, which runs on the server and in the browser before any page renders. In a plain Svelte app,
import it in `main.ts`, before `mount()`:

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import 'virtual:localess';
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

{@render children()}
```

TypeScript learns the virtual module from `@localess/svelte/vite/virtual-modules`, a types-only entry. Reference it in `src/app.d.ts`:

```typescript
/// <reference types="@localess/svelte/vite/virtual-modules" />
```

## Options: `LocalessOptions`

| Option              | Default   | What it does                                                                                                                                                                                                               |
| ------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin`            | required  | The Localess origin, with protocol: `https://my-localess.web.app`                                                                                                                                                          |
| `spaceId`           | required  | The space ID, from the space settings                                                                                                                                                                                      |
| `enableSync`        | `false`   | Loads the Visual Editor sync script when the page is open in the editor (`docs/visual-editor.md`)                                                                                                                          |
| `debug`             | `false`   | Turns on the sync script's messages                                                                                                                                                                                        |
| `componentsDir`     | none      | Folder, from the project root, whose `.svelte` files are registered, subfolders included, without Storybook stories (`*.stories.svelte`). Unset, no folder is read                                                         |
| `components`        | none      | `Record<schemaId, path>`: components registered by hand, paths relative to `componentsDir` (the project root without one), `'blocks.ts#HeroBlock'` for a named export. An entry always wins over a file in `componentsDir` |
| `fallbackComponent` | a message | What a block whose schema has no component renders: the path of a component, written as in `components`; `false` for nothing, with no warning. Unset, a message naming the schema                                          |

A missing `origin` or `spaceId`, or a path that does not resolve, fails the build. `svelte-kit sync`, which projects run on install, works
without them. The fallback's file is not registered for a schema, even inside `componentsDir`. An option that is not in the table, such as a
`token` passed by mistake, never reaches the browser bundle.

## Check the configuration

The dev server and the build print how the plugin is configured, in the terminal, so `defineLocaless()` prints nothing in the browser:

```
[Localess] @localess/svelte 5.0.0

  Origin          https://my-localess.web.app
  Space           your-space-id
  Components      12 from src/lib/components/localess, 3 set by hand
  Fallback        message naming the schema (default)
  Visual Editor   enabled
  Debug           disabled (default)
```

A `⚠` marks a likely mistake, such as a `componentsDir` that does not exist. Vite's `logLevel: 'warn'` or `'silent'` hides the message.

## Which schema a file serves

A file serves the schema whose **type name** its file name gives: `schemaTypeName` (exported by `@localess/svelte`) turns `-`, `_` and `.`
into word breaks and starts each word upper case, as Localess names a schema's types. So any naming convention works, with no option to set:

| File                                                            | Serves the schema ids                                    |
| --------------------------------------------------------------- | -------------------------------------------------------- |
| `HeroBanner.svelte`, `hero-banner.svelte`, `hero_banner.svelte` | `HeroBanner`, `hero-banner`, `hero_banner`, `heroBanner` |
| `page.svelte`, `Page.svelte`                                    | `Page`, `page`                                           |

Localess refuses two schema ids with one type name, so a match is never ambiguous. The case inside a word is kept, as Localess keeps it:
`HTMLBlock.svelte` serves `HTMLBlock`, not `html-block` (`HtmlBlock`).

The component is the file's default export, as in every `.svelte` file. Keep components that are not schemas out of `componentsDir`: every
`.svelte` file there is registered.

A `components` entry wins over a file that takes its name, without a warning. Two files with one name (`blocks/Hero.svelte` and
`sections/Hero.svelte`, or `Hero.svelte` and `hero.svelte`) collide: the first in path order is kept, and the app logs a warning naming
both.
