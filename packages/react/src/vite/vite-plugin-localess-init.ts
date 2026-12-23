import type { Plugin } from 'vite';

import { VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID } from './vite-plugin-localess-components.js';

const VIRTUAL_MODULE_ID = 'virtual:localess-init';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;

export interface LocalessInitOptions {
  origin: string;
  spaceId: string;
  /**
   * Shipped to the browser bundle too, where every visitor can read it: a Public token (`pub_…`) on a public site. A Preview
   * token (`prv_…`) works as well, and lets every visitor read every draft of the space.
   */
  token: string;
  version?: 'draft';
  cacheTTL?: number | false;
  debug?: boolean;
  enableSync?: boolean;
}

/**
 * Builds `virtual:localess-init`, calling `localessInit()` with the component
 * registry and fallback component from `virtual:localess-components`, identically on
 * every Vite build graph (SSR and client alike).
 *
 * The `token` therefore reaches the browser bundle on both graphs. A server-only
 * setup is planned (`docs/roadmap/browser-token-split.md`).
 */
export function vitePluginLocalessInit(options: LocalessInitOptions): Plugin {
  return {
    name: 'vite-plugin-localess-init',
    async resolveId(id: string) {
      if (id === VIRTUAL_MODULE_ID) {
        return RESOLVED_VIRTUAL_MODULE_ID;
      }
    },
    async load(id: string) {
      if (id !== RESOLVED_VIRTUAL_MODULE_ID) {
        return;
      }

      return {
        code: `
          import { localessInit } from "@localess/react";
          import { localessComponents, localessFallbackComponent } from "${VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID}";
          localessInit({ ...${JSON.stringify(options)}, components: localessComponents, fallbackComponent: localessFallbackComponent, __configPrinted: true });
        `,
        moduleType: 'js',
      };
    },
  };
}
