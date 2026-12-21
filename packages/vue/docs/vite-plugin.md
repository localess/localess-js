# `@localess/vue/vite`: registering components from a folder

The plugin builds the component registry from your files, so you do not list every component in `main.ts`. It only registers components: it
never sees a token, and fetches nothing.

```typescript
// vite.config.ts
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import { localess } from '@localess/vue/vite';

export default defineConfig({
  plugins: [vue(), localess({ componentsDir: 'src/components/localess' })],
});
```

```typescript
// main.ts
import { Localess } from '@localess/vue';
import { localessComponents } from 'virtual:localess-vue-components';

app.use(Localess, { origin, spaceId, token, components: localessComponents });
```

TypeScript learns the virtual module from `@localess/vue/vite/virtual-modules`, a types-only entry. Add it to your `tsconfig.json` the way
you add `vite/client`:

```json
{ "compilerOptions": { "types": ["vite/client", "@localess/vue/vite/virtual-modules"] } }
```

## Options: `LocalessOptions`

| Option          | Default | What it does                                                                                                                                                                                                                                                             |
| --------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `componentsDir` | none    | Folder, from the project root, whose `.vue` files are registered, subfolders included, without Histoire stories (`*.story.vue`). Unset, no folder is read                                                                                                                |
| `components`    | none    | `Record<schemaId, path>`: components registered by hand, paths relative to `componentsDir` (the project root without one), `'blocks.ts#HeroBlock'` for a named export. An entry always wins over a file in `componentsDir`; a path that does not resolve fails the build |

`VIRTUAL_LOCALESS_VUE_COMPONENTS_MODULE_ID` is the module id, `'virtual:localess-vue-components'`.

The plugin has no fallback option: pass `fallbackComponent` to `app.use(Localess, …)` with the registry.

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
