import type { AstroIntegration } from 'astro';

import { localessLogo } from '../dev-toolbar/localess-logo.js';
import type { LocalessClientOptions } from '../models/index.js';
import type { LocalessOptions } from '../models/index.js';
import { localessTokenProblem } from '../utils/index.js';
import { vitePluginImportLocalessComponents } from '../vite-plugins/vite-plugin-import-localess-components.js';
import { vitePluginLocalessInit } from '../vite-plugins/vite-plugin-localess-init.js';
import { vitePluginLocalessOptions } from '../vite-plugins/vite-plugin-localess-options.js';
import { printConfig } from './print-config.js';

const RELOAD_DEBOUNCE_MS = 500;

/**
 * The `localess()` Astro integration. Add it to `astro.config.mjs`'s `integrations` array
 * to configure `@localess/astro` — replaces the old `localessInit()` frontmatter call.
 *
 * @example
 * ```js
 * // astro.config.mjs
 * import { defineConfig } from 'astro/config';
 * import { localess } from '@localess/astro';
 *
 * export default defineConfig({
 *   integrations: [localess({
 *     origin: process.env.LOCALESS_ORIGIN,
 *     spaceId: process.env.LOCALESS_SPACE_ID,
 *     token: process.env.LOCALESS_TOKEN,
 *     enableSync: true,
 *   })],
 * });
 * ```
 */
export function localessIntegration(options: LocalessOptions): AstroIntegration {
  const resolvedOptions: Required<Pick<LocalessOptions, 'enableSync' | 'livePreview'>> & LocalessOptions = {
    enableSync: false,
    livePreview: false,
    ...options,
  };

  const {
    origin,
    spaceId,
    token,
    version,
    debug,
    cacheTTL,
    timeoutMs,
    retry,
    fetchInit,
    componentsDir,
    components,
    fallbackComponent,
    enableSync,
    livePreview,
  } = resolvedOptions;

  const problem = token ? localessTokenProblem(token, { version }) : undefined;
  if (problem) throw new Error(`[@localess/astro] localess() "token": ${problem}`);

  // Serialized into the generated `virtual:localess-init` module, so every field here must survive
  // `JSON.stringify`. That is why `fetch` is not forwarded — see `LocalessOptions`.
  const clientOptions: LocalessClientOptions = { origin, spaceId, token, version, debug, cacheTTL, timeoutMs, retry, fetchInit };

  return {
    name: '@localess/astro',
    hooks: {
      'astro:config:setup': ({ updateConfig, injectScript, addDevToolbarApp, addMiddleware, config, command, logger }) => {
        updateConfig({
          vite: {
            plugins: [
              vitePluginLocalessInit(clientOptions),
              // Narrow object, not the full resolvedOptions, so `token` never ends up inside
              // virtual:localess-options. spaceId (not a secret) is read by the live-preview middleware,
              // which can't use import.meta.env — that gets inlined at this package's own
              // build time, not the consumer's, since @localess/astro ships pre-built code.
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

        injectScript(
          'page-ssr',
          `
            import { localessClientInstance } from "virtual:localess-init";
            globalThis.localessClientInstance = localessClientInstance;
          `
        );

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
