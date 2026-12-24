import type { LocalessOptions } from '../models/index.js';
import { logLocalessConfig } from '../utils/index.js';
import { normalizePath } from '../utils/normalize-path.js';
import { componentPath } from '../vite-plugins/vite-plugin-import-localess-components.js';

/** How many files of `componentsDir` are registered, or `undefined` when the folder does not exist. */
function countComponentFiles(rootUrl: URL, componentsDir: string, fallbackComponent: string | false | undefined): number | undefined {
  const { existsSync, readdirSync } = process.getBuiltinModule('node:fs');
  const { join } = process.getBuiltinModule('node:path');
  const root = process.getBuiltinModule('node:url').fileURLToPath(rootUrl);
  const dir = join(root, normalizePath(componentsDir));
  if (!existsSync(dir)) return undefined;
  const fallback = fallbackComponent ? join(root, componentPath(componentsDir, fallbackComponent)) : undefined;
  return readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.astro') && join(dir, file) !== fallback)
    .length;
}

/**
 * Prints the integration's configuration in the terminal. It asks Node.js for its modules at run time instead of importing
 * them: `@localess/astro` loads in the browser too, and an import would warn in every site's build.
 *
 * @param options the integration's options, as the user wrote them
 * @param root the project's root folder
 * @param log where to print
 */
export function printConfig(options: LocalessOptions, root: URL, log: (message: string) => void): void {
  const { origin, spaceId, debug, componentsDir, components, fallbackComponent, enableSync, livePreview } = options;
  logLocalessConfig(
    {
      sdk: '@localess/astro',
      origin,
      spaceId,
      debug,
      enableSync,
      livePreview,
      fallbackComponent,
      components: {
        registered: Object.keys(components ?? {}).length,
        ...(componentsDir && {
          dir: componentsDir,
          files: countComponentFiles(root, componentsDir, fallbackComponent),
        }),
      },
    },
    log
  );
}
