import type { InjectionKey } from 'vue';

import type { LocalessAssets, LocalessClient } from '../models/index.js';

export const LOCALESS_INJECTION_KEY: InjectionKey<LocalessClient> = Symbol('localess');

/** The asset URL builders the plugin always provides, with or without a token; read them with `useLocalessAssets()`. */
export const LOCALESS_ASSETS_INJECTION_KEY: InjectionKey<LocalessAssets> = Symbol('localess-assets');
