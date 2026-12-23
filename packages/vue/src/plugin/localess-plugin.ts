import type { App, Plugin } from 'vue';

import { defineLocaless, type LocalessVueInitOptions } from '../client.js';
import { localessAssets } from '../utils/index.js';
import { LOCALESS_ASSETS_INJECTION_KEY, LOCALESS_INJECTION_KEY } from './localess-symbol.js';

export const Localess: Plugin<LocalessVueInitOptions> = {
  install(app: App, options: LocalessVueInitOptions) {
    const client = defineLocaless(options);
    if (client) app.provide(LOCALESS_INJECTION_KEY, client);
    app.provide(LOCALESS_ASSETS_INJECTION_KEY, localessAssets({ origin: options.origin, spaceId: options.spaceId }));
  },
};
