# Vite plugin: `@localess/react/vite`

For apps built with Vite: TanStack Start, React Router v7 and v8 (framework mode), Remix Vite, and a plain Vite app. The plugin builds the
component registry from your files and generates one `defineLocaless()` call that runs the same way in the server and the browser module
graphs. Next.js is not Vite-based; use `defineLocaless()` directly there.

The plugin sets up rendering, not fetching, so it takes no token: what it generates is also in the browser bundle, where every visitor can
read it. Fetch with a client of your own. The complete setup, with the client and a page route, is in your framework's page:
[react-router.md](react-router.md), [tanstack-start.md](tanstack-start.md) or [vite.md](vite.md).

## Setup

```ts
// vite.config.ts
import { defineConfig, loadEnv } from 'vite';
import { localess } from '@localess/react/vite';

export default defineConfig(({ mode }) => {
  // Vite does not put .env values into process.env while it loads this file.
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      localess({
        origin: env.LOCALESS_ORIGIN,
        spaceId: env.LOCALESS_SPACE_ID,
        enableSync: env.LOCALESS_PREVIEW === 'true', // only on the deployment editors use
        componentsDir: 'src/components/localess', // React Router: 'app/components/localess'
        components: { HeroSection: 'overrides/Hero.tsx#HeroOverride' }, // optional
        fallbackComponent: 'Fallback.tsx', // optional
      }),
      // then your framework's plugin, e.g. tanstackStart()
    ],
  };
});
```

Import the generated init module once, in a module both the server and the browser load before any page renders, which is the root route:
`src/routes/__root.tsx` (TanStack Start) or `app/root.tsx` (React Router). In a plain Vite app, import it in `main.tsx`:

```ts
// src/routes/__root.tsx, app/root.tsx or src/main.tsx
import 'virtual:localess';
```

For that import to type-check, add the plugin's ambient types to `tsconfig.json`, or to `tsconfig.app.json` when `tsconfig.json` only lists
`references`, as in an app made with `npm create vite`:

```json
{ "compilerOptions": { "types": ["vite/client", "@localess/react/vite/virtual-modules"] } }
```

## Options (`LocalessOptions`)

| Option                | Default  | Meaning                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin`, `spaceId`   | required | Passed to `defineLocaless()`. The build fails if one is missing; a tool that only loads the Vite config, such as Vitest or `react-router typegen`, works.                                                                                                                                                                                                                                          |
| `debug`, `enableSync` | `false`  | Passed to `defineLocaless()` unchanged: see [setup.md](setup.md#definelocaless).                                                                                                                                                                                                                                                                                                                   |
| `componentsDir`       | none     | Folder, from the project root, whose components are registered (below). Unset, no folder is read. React Router keeps code in `app/`.                                                                                                                                                                                                                                                               |
| `components`          | none     | `Record<schemaId, path>`: components registered by hand, paths relative to `componentsDir` (the project root without one), `#ExportName` for a named export. An entry always wins over a file in `componentsDir`; a path that does not resolve fails the build.                                                                                                                                    |
| `fallbackComponent`   | none     | Path, as in `components`, of the component a block whose schema has no component renders, instead of the "No component for schema …" message. It receives the same props, and is never registered for a schema, even inside `componentsDir`. `false` renders nothing for such a block, and logs no warning: to keep the message for the people who edit the site, set it in the public build only. |

When the dev server or a build starts, `localess()` prints its configuration in the terminal, so a build log shows what a deployment used.
The browser's console does not get it:

```
[Localess] @localess/react 5.0.0

  Origin          https://cms.example.com
  Space           your-space-id
  Components      12 from src/components/localess, 3 set by hand
  Fallback        message naming the schema (default)
  Visual Editor   enabled
  Debug           disabled (default)
```

A `⚠` marks a likely mistake, such as a `componentsDir` that does not exist. Vite's `logLevel: 'warn'` or `'silent'` hides the message. The
token's type, the version and the cache are not in it: your `localessClient()` prints them when the server loads its file
([setup.md](setup.md#check-the-configuration)).

`localess()` returns three Vite plugins. One prints that message; the other two generate a virtual module each:

- `virtual:localess-components`: the `components` entries, then every `.tsx` / `.jsx` file under `componentsDir`, in subfolders too, without
  `*.test.*`, `*.spec.*` and `*.stories.*` files; and the fallback component.
- `virtual:localess`: imports `defineLocaless` from `@localess/react` and calls it with your options, that registry and the fallback
  component.

## Which schema a file serves

A file serves the schema whose **type name** its file name gives: `schemaTypeName` (exported by `@localess/react`) turns `-`, `_` and `.`
into word breaks and starts each word upper case, as Localess names a schema's types. So any naming convention works, with no option to set:

| File                                                   | Serves the schema ids                                    |
| ------------------------------------------------------ | -------------------------------------------------------- |
| `HeroBanner.tsx`, `hero-banner.tsx`, `hero_banner.tsx` | `HeroBanner`, `hero-banner`, `hero_banner`, `heroBanner` |
| `page.tsx`, `Page.tsx`                                 | `Page`, `page`                                           |

Localess refuses two schema ids with one type name, so a match is never ambiguous. The case inside a word is kept, as Localess keeps it:
`HTMLBlock.tsx` serves `HTMLBlock`, not `html-block` (`HtmlBlock`).

The component is the file's default export, else its export named after the schema (`hero-banner.tsx` → `export function HeroBanner`). A
file with neither fails when the registry loads, naming the file. Keep helpers and `index.tsx` files out of `componentsDir`: every other
`.tsx` file there is registered.

A `components` entry wins over a file that takes its name, without a warning. Two files with one name (`blocks/Hero.tsx` and
`sections/Hero.tsx`, or `Hero.tsx` and `hero.tsx`) collide: the first in path order is kept, and the app logs a warning naming both.
