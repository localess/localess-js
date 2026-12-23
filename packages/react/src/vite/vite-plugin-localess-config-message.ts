import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import type { Plugin, ResolvedConfig } from 'vite';

import { logLocalessConfig } from '../core/utils/config-message.js';
import type { LocalessOptions } from './localess.js';
import { componentPath } from './vite-plugin-localess-components.js';

/** How many files of `componentsDir` are registered, or `undefined` when the folder does not exist. */
function countComponentFiles(root: string, componentsDir: string, fallbackComponent: string | false | undefined): number | undefined {
  const dir = join(root, componentsDir);
  if (!existsSync(dir)) return undefined;
  const fallback = fallbackComponent ? componentPath('', fallbackComponent).importPath.replace(/\.[jt]sx$/, '') : undefined;
  return readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(
    file =>
      /\.[jt]sx$/.test(file) &&
      !/\.(test|spec|stories)\.[^/\\]*$/.test(file) &&
      `/${file.replaceAll('\\', '/').replace(/\.[jt]sx$/, '')}` !== fallback
  ).length;
}

/**
 * Prints the configuration in the terminal when the dev server or a build starts. The generated `defineLocaless()` call then
 * prints none. A Vitest run, which loads the app's Vite config too, prints nothing.
 */
export function vitePluginLocalessConfigMessage(options: LocalessOptions): Plugin {
  const { origin, spaceId, debug, enableSync, componentsDir, components, fallbackComponent } = options;
  let config: ResolvedConfig;
  const print = () =>
    logLocalessConfig(
      {
        sdk: '@localess/react',
        origin,
        spaceId,
        debug,
        enableSync,
        fallbackComponent,
        components: {
          registered: Object.keys(components ?? {}).length,
          ...(componentsDir && { dir: componentsDir, files: countComponentFiles(config.root, componentsDir, fallbackComponent) }),
        },
      },
      message => config.logger.info(message)
    );
  return {
    name: 'vite-plugin-localess-config-message',
    configResolved(resolved) {
      config = resolved;
    },
    configureServer() {
      if (!process.env.VITEST) print();
    },
    buildStart() {
      if (config.command === 'build') print();
    },
  };
}
