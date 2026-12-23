import type { Plugin } from 'vite';

import { vitePluginLocalessComponents } from './vite-plugin-localess-components.js';
import { vitePluginLocalessConfigMessage } from './vite-plugin-localess-config-message.js';
import { type LocalessInitOptions, vitePluginLocalessInit } from './vite-plugin-localess-init.js';

export interface LocalessOptions extends LocalessInitOptions {
  /**
   * Folder, from the project root, whose `.tsx` and `.jsx` files are registered as schema components, subfolders
   * included; `*.test.*`, `*.spec.*` and `*.stories.*` files are skipped. A file serves the schema whose name
   * (`schemaTypeName`) its file name gives: `hero-banner.tsx` and `HeroBanner.tsx` both serve `hero-banner` and
   * `HeroBanner`. It is registered with its default export, else its export of that name (`HeroBanner`).
   *
   * Unset, no folder is read: only {@link LocalessOptions.components} registers components.
   */
  componentsDir?: string;
  /**
   * Schema id to the path of its component, relative to `componentsDir`, or to the project root without one. Suffix a
   * path with `#ExportName` for a named export. An entry always wins over a file found in `componentsDir`, and a path
   * that does not resolve fails the build.
   */
  components?: Record<string, string>;
  /**
   * What a block renders when its schema has no component, such as a schema added in Localess after the
   * site was built:
   *
   * - **a path**: the component in that file, with the same props as a schema component (`data`, `links`, `references`,
   *   `assets` and `locale`). Written as in {@link LocalessOptions.components}: relative to `componentsDir`, or to the
   *   project root without one, with `#ExportName` for a named export. The build fails when it does not resolve;
   * - **`false`**: nothing, and no warning is logged;
   * - **not set**: a message naming the schema, also logged as a warning.
   *
   * The file is not registered for a schema, even inside `componentsDir`.
   *
   * @example
   * ```ts
   * localess({ componentsDir: 'src/components/localess', fallbackComponent: 'Fallback.tsx' });
   * ```
   */
  fallbackComponent?: string | false;
}

/**
 * The `localess()` Vite plugin for React SSR frameworks (TanStack Start,
 * React Router v7 framework mode, Remix Vite). Add it to `vite.config.ts`'s
 * `plugins` array to replace hand-written, duplicated `defineLocaless()` calls
 * across your server and client module graphs.
 *
 * It takes no token: its options reach the browser bundle. Fetch with a `localessClient()` of your own, in a file only
 * the server loads.
 *
 * A missing `origin` or `spaceId` fails when `virtual:localess` is built or first served, not here: tools that only load
 * the Vite config, such as Vitest, run without the environment variables too.
 *
 * @example
 * ```ts
 * // vite.config.ts
 * import { defineConfig } from 'vite';
 * import { localess } from '@localess/react/vite';
 *
 * export default defineConfig({
 *   plugins: [
 *     localess({
 *       origin: process.env.LOCALESS_ORIGIN!,
 *       spaceId: process.env.LOCALESS_SPACE_ID!,
 *       enableSync: true,
 *       componentsDir: 'src/components/localess',
 *     }),
 *   ],
 * });
 * ```
 */
export function localess(options: LocalessOptions): Plugin[] {
  const { componentsDir, components, fallbackComponent, ...initOptions } = options;

  return [
    vitePluginLocalessComponents({ componentsDir, components, fallbackComponent }),
    vitePluginLocalessInit(initOptions),
    vitePluginLocalessConfigMessage(options),
  ];
}
