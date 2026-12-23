import type { Plugin } from 'vite';

import { vitePluginLocalessComponents } from './vite-plugin-localess-components.js';
import { vitePluginLocalessConfigMessage } from './vite-plugin-localess-config-message.js';
import { type LocalessInitOptions, vitePluginLocalessInit } from './vite-plugin-localess-init.js';

export interface LocalessOptions extends LocalessInitOptions {
  /**
   * Folder, from the project root, whose `.svelte` files are registered as schema components, subfolders included;
   * Storybook stories (`*.stories.svelte`) are skipped. A file serves the schema whose name (`schemaTypeName`) its file name
   * gives: `hero-banner.svelte` and `HeroBanner.svelte` both serve `hero-banner` and `HeroBanner`.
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
   * localess({ componentsDir: 'src/lib/components/localess', fallbackComponent: 'Fallback.svelte' });
   * ```
   */
  fallbackComponent?: string | false;
}

/**
 * The `localess()` Vite plugin: registers your components from a folder and calls `defineLocaless()` for you, wherever
 * the app imports `virtual:localess`. Add it to `plugins` in `vite.config.ts`.
 *
 * It takes no token: its options reach the browser bundle. Fetch with a `localessClient()` of your own.
 *
 * A missing `origin` or `spaceId` fails when `virtual:localess` is built or first served, not here: `svelte-kit sync`,
 * which projects run on install, loads the Vite config too, where a fresh clone may have no environment variables yet.
 *
 * @example
 * ```ts
 * // vite.config.ts
 * import { sveltekit } from '@sveltejs/kit/vite';
 * import { defineConfig } from 'vite';
 * import { localess } from '@localess/svelte/vite';
 *
 * export default defineConfig({
 *   plugins: [
 *     localess({
 *       origin: 'https://my-localess.web.app',
 *       spaceId: 'YOUR_SPACE_ID',
 *       enableSync: true,
 *       componentsDir: 'src/lib/components/localess',
 *     }),
 *     sveltekit(),
 *   ],
 * });
 *
 * // In the <script> of src/routes/+layout.svelte
 * import 'virtual:localess';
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
