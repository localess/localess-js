import type { Plugin } from 'vite';

import { vitePluginLocalessComponents } from './vite-plugin-localess-components.js';

export interface LocalessOptions {
  /**
   * Folder, from the project root, whose `.vue` files are registered as schema components, subfolders included;
   * Histoire stories (`*.story.vue`) are skipped. A file serves the schema whose name (`schemaTypeName`) its file name
   * gives: `hero-banner.vue` and `HeroBanner.vue` both serve `hero-banner` and `HeroBanner`.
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
}

/**
 * The `@localess/vue/vite` plugin: builds `virtual:localess-vue-components`, the registry to pass as the `Localess`
 * plugin's `components`, from `componentsDir` and `components`.
 */
export function localess(options: LocalessOptions = {}): Plugin[] {
  const { componentsDir, components } = options;
  return [vitePluginLocalessComponents({ componentsDir, components })];
}
