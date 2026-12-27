# `@localess/vue/vite`: components from a folder, and the setup call

The plugin builds the component registry from your files and generates the `defineLocaless()` call, so `main.ts` only imports it. It works
as `@localess/react/vite` does. For Nuxt, use `@localess/nuxt` instead.

The plugin sets up rendering, not fetching, so it takes no token: what it generates is in the browser bundle, where every visitor can read
it. Fetch with a client of your own. The complete setup, with SSR, SSG and an SPA, is in [vite.md](vite.md).

## Setup

```typescript
// vite.config.ts
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';
import { localess } from '@localess/vue/vite';

export default defineConfig(({ mode }) => {
  // Vite does not put .env values into process.env while it loads this file.
  const env = loadEnv(mode, process.cwd());
  return {
    plugins: [
      vue(),
      localess({
        origin: env.VITE_LOCALESS_ORIGIN,
        spaceId: env.VITE_LOCALESS_SPACE_ID,
        enableSync: env.VITE_LOCALESS_PREVIEW === 'true', // only on the deployment editors use
        componentsDir: 'src/components/localess',
        components: { HeroSection: 'overrides/Hero.vue' }, // optional
        fallbackComponent: 'Fallback.vue', // optional
      }),
    ],
  };
});
```

Import the generated module once, before the app mounts:

```typescript
// main.ts
import 'virtual:localess';
import { createApp } from 'vue';
import App from './App.vue';

createApp(App).mount('#app');
```

An app rendered on a server imports it in a module that both its server entry and its browser entry load.

TypeScript learns the virtual module from `@localess/vue/vite/virtual-modules`, a types-only entry. Reference it in `env.d.ts`, where an app
made with `npm create vue` has `vite/client` already:

```typescript
// env.d.ts
/// <reference types="vite/client" />
/// <reference types="@localess/vue/vite/virtual-modules" />
```

Or add it to `compilerOptions.types` of the `tsconfig` that covers `src`: `tsconfig.app.json`, when `tsconfig.json` only lists `references`.
A server file that reads `process.env` needs `"node"` in `types` too, from `@types/node`.

`localessClient()` needs the same `origin` and `spaceId`, in its own file: read both from the same environment variables, as above.

## Options: `LocalessOptions`

| Option              | Default   | What it does                                                                                                                                                                                                               |
| ------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin`            | required  | The Localess origin, with protocol: `https://cms.example.com`                                                                                                                                                              |
| `spaceId`           | required  | The space ID, from the space settings                                                                                                                                                                                      |
| `enableSync`        | `false`   | Loads the Visual Editor sync script when the page is open in the editor (`docs/visual-editor.md`)                                                                                                                          |
| `debug`             | `false`   | Turns on the sync script's messages                                                                                                                                                                                        |
| `componentsDir`     | none      | Folder, from the project root, whose `.vue` files are registered, subfolders included, without Histoire stories (`*.story.vue`). Unset, no folder is read                                                                  |
| `components`        | none      | `Record<schemaId, path>`: components registered by hand, paths relative to `componentsDir` (the project root without one), `'blocks.ts#HeroBlock'` for a named export. An entry always wins over a file in `componentsDir` |
| `fallbackComponent` | a message | What a block whose schema has no component renders: the path of a component, written as in `components`; `false` for nothing, with no warning. Unset, a message naming the schema                                          |

A missing `origin` or `spaceId`, or a path that does not resolve, fails the build. A tool that only loads the Vite config, such as Vitest,
works without them. The fallback's file is not registered for a schema, even inside `componentsDir`. An option that is not in the table,
such as a `token` passed by mistake, never reaches the browser bundle.

An app that learns its `origin` at run time, or registers components lazily, does without the plugin: call `defineLocaless()` with a
registry of your own (`docs/setup.md`).

## Check the configuration

The dev server and the build print how the plugin is configured, in the terminal, so `defineLocaless()` prints nothing in the browser:

```
[Localess] @localess/vue 5.0.0

  Origin          https://cms.example.com
  Space           your-space-id
  Components      12 from src/components/localess, 3 set by hand
  Fallback        message naming the schema (default)
  Visual Editor   enabled
  Debug           disabled (default)
```

A `⚠` marks a likely mistake, such as a `componentsDir` that does not exist. Vite's `logLevel: 'warn'` or `'silent'` hides the message.

## Which schema a file serves

A file serves the schema whose **type name** its file name gives: `schemaTypeName` (exported by `@localess/vue`) turns `-`, `_` and `.` into
word breaks and starts each word upper case, as Localess names a schema's types. So any naming convention works, with no option to set:

| File                                                   | Serves the schema ids                                    |
| ------------------------------------------------------ | -------------------------------------------------------- |
| `HeroBanner.vue`, `hero-banner.vue`, `hero_banner.vue` | `HeroBanner`, `hero-banner`, `hero_banner`, `heroBanner` |
| `page.vue`, `Page.vue`                                 | `Page`, `page`                                           |

Localess refuses two schema ids with one type name, so a match is never ambiguous. The case inside a word is kept, as Localess keeps it:
`HTMLBlock.vue` serves `HTMLBlock`, not `html-block` (`HtmlBlock`).

The component is the file's default export, as in every `.vue` file. Keep components that are not schemas out of `componentsDir`: every
`.vue` file there is registered.

A `components` entry wins over a file that takes its name, without a warning. Two files with one name (`blocks/Hero.vue` and
`sections/Hero.vue`, or `Hero.vue` and `hero.vue`) collide: the first in path order is kept, and the app logs a warning naming both.

ESLint's `vue/multi-word-component-names` rule reports a single-word file such as `Page.vue`. A schema names the file, so turn the rule off
for `componentsDir`, or give the schema a two-word id.
