import type { Plugin } from 'vite';

import { VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID } from './vite-plugin-localess-components.js';

const VIRTUAL_MODULE_ID = 'virtual:localess-init';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;

export interface LocalessInitOptions {
  origin: string;
  spaceId: string;
  token: string;
  /**
   * Lets a Preview token be `token` instead of failing the build, with a warning in the build output
   * and in the browser console. The token is then in the browser bundle: every visitor can read it and
   * use it to read every draft of the space. Set it only on a deployment that is not public, such as
   * one behind a login or a VPN.
   *
   * @default false
   */
  dangerouslyAllowPreviewTokenInBrowser?: boolean;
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
 * The `token` therefore reaches the browser bundle on both graphs: `localess()`
 * accepts a Public token (`pub_…`) only, unless `dangerouslyAllowPreviewTokenInBrowser`
 * lets a Preview token through with a warning. A server-only token option, for drafts
 * with a Preview token, is planned (`docs/roadmap/browser-token-split.md`).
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
