import type { Plugin } from 'vite';

import { VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID } from './vite-plugin-localess-components.js';

const VIRTUAL_MODULE_ID = 'virtual:localess';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;

export interface LocalessInitOptions {
  /** Address of your Localess instance, with protocol, such as `https://my-localess.web.app`. */
  origin: string;
  /** Localess space ID, from the space's settings. */
  spaceId: string;
  /** Turns on the sync script's own messages. */
  debug?: boolean;
  /** Loads the Visual Editor sync script when the page is open in the editor, for live edits. */
  enableSync?: boolean;
}

/**
 * Builds `virtual:localess`, calling `defineLocaless()` with the component
 * registry and fallback component from `virtual:localess-components`, identically on
 * every Vite build graph (SSR and client alike).
 *
 * Both graphs get the options as they are, so only the named ones are written: a `token` passed by mistake never reaches
 * the browser bundle.
 */
export function vitePluginLocalessInit({ origin, spaceId, debug, enableSync }: LocalessInitOptions): Plugin {
  const options = JSON.stringify({ origin, spaceId, debug, enableSync });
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
      if (!origin || !spaceId) {
        throw new Error('[@localess/svelte/vite] localess() requires "origin" and "spaceId".');
      }

      return {
        code: `
          import { defineLocaless } from "@localess/svelte";
          import { localessComponents, localessFallbackComponent } from "${VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID}";
          defineLocaless({ ...${options}, components: localessComponents, fallbackComponent: localessFallbackComponent, __configPrinted: true });
        `,
        moduleType: 'js',
      };
    },
  };
}
