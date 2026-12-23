import type { AstroIntegration } from 'astro';

import { localessLogo } from '../dev-toolbar/localess-logo.js';
import type { LocalessOptions } from '../models/index.js';
import { vitePluginImportLocalessComponents } from '../vite-plugins/vite-plugin-import-localess-components.js';
import { vitePluginLocalessOptions } from '../vite-plugins/vite-plugin-localess-options.js';
import { printConfig } from './print-config.js';

const RELOAD_DEBOUNCE_MS = 500;

/** Built like @localess/client builds asset URLs: trailing slashes stripped from the origin. */
function assetPathPrefix(origin: string, spaceId: string): string {
  return `${origin.replace(/\/+$/, '')}/api/cdn/v1/spaces/${spaceId}/assets/`;
}

/**
 * The `localess()` Astro integration: which component renders which schema, live editing in the Visual Editor, and the space
 * asset URLs point to. Add it to `integrations` in `astro.config.mjs`.
 *
 * It fetches nothing and takes no token: fetch with a client of your own, created with `localessClient()` in a file only the
 * server loads.
 *
 * `astro dev` and `astro build` print how it is configured.
 *
 * @example
 * ```js
 * // astro.config.mjs
 * import { defineConfig } from 'astro/config';
 * import { localess } from '@localess/astro';
 *
 * export default defineConfig({
 *   integrations: [localess({
 *     origin: 'https://my-localess.web.app',
 *     spaceId: 'YOUR_SPACE_ID',
 *     componentsDir: 'src/components/localess',
 *     enableSync: true,
 *   })],
 * });
 * ```
 */
export function localessIntegration(options: LocalessOptions): AstroIntegration {
  const { origin, spaceId, debug, componentsDir, components, fallbackComponent, enableSync = false, livePreview = false } = options;

  if (!origin || !spaceId) {
    throw new Error('[@localess/astro] `origin` and `spaceId` are required. Set them in `localess()` in astro.config.mjs.');
  }

  return {
    name: '@localess/astro',
    hooks: {
      'astro:config:setup': ({ updateConfig, injectScript, addDevToolbarApp, addMiddleware, config, command, logger }) => {
        updateConfig({
          vite: {
            define: { __LOCALESS_ASTRO_ASSET_PATH__: JSON.stringify(assetPathPrefix(origin, spaceId)) },
            plugins: [
              vitePluginLocalessOptions({ spaceId }),
              vitePluginImportLocalessComponents({ componentsDir, components, fallbackComponent }),
            ],
          },
        });

        if (livePreview && config?.output !== 'server') {
          throw new Error(
            'To use @localess/astro\'s livePreview feature, Astro must be configured with `output: "server"`. Disable livePreview or switch to SSR mode.'
          );
        }

        if (livePreview) {
          injectScript(
            'page',
            `
              import { loadLocalessSync, handleLocalessMessage } from "@localess/astro";
              window.__localessSpaceId = ${JSON.stringify(spaceId)};
              loadLocalessSync(${JSON.stringify(origin)}, { debug: ${JSON.stringify(debug === true)}, sdk: '@localess/astro' }).then(() => {
                window.localess?.on(['save', 'publish', 'unpublish', 'input', 'change'], handleLocalessMessage);
              }).catch(error => console.error('[Localess] Failed to load sync script.', error));
            `
          );
          addMiddleware({ entrypoint: '@localess/astro/middleware', order: 'pre' });
        } else if (enableSync) {
          injectScript(
            'page',
            `
              import { loadLocalessSync } from "@localess/astro";
              let reloadTimeout;
              loadLocalessSync(${JSON.stringify(origin)}, { debug: ${JSON.stringify(debug === true)}, sdk: '@localess/astro' }).then(() => {
                window.localess?.on(['save', 'publish', 'unpublish'], () => {
                  clearTimeout(reloadTimeout);
                  reloadTimeout = setTimeout(() => window.location.reload(), ${RELOAD_DEBOUNCE_MS});
                });
              }).catch(error => console.error('[Localess] Failed to load sync script.', error));
            `
          );
        }

        addDevToolbarApp({
          id: 'localess',
          name: 'Localess',
          icon: localessLogo,
          entrypoint: '@localess/astro/toolbarApp',
        });

        if ((command === 'dev' || command === 'build') && !process.env.VITEST) {
          printConfig(options, config.root, message => logger.info(message));
        }
      },
    },
  };
}

export { localessIntegration as localess };
