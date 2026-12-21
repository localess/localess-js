import { inject } from 'vue';

import type { LocalessAssets } from '../models/index.js';
import { LOCALESS_ASSETS_INJECTION_KEY } from '../plugin/localess-symbol.js';

/**
 * Asset URL builders (`assetLink`, `assetOriginalLink`, `assetDownloadLink`) for the plugin's space.
 * They need no token, so they work when the plugin was installed without one, unlike `useLocaless()`.
 * @throws {Error} When the Localess plugin is not installed.
 */
export function useLocalessAssets(): LocalessAssets {
  const assets = inject(LOCALESS_ASSETS_INJECTION_KEY, null);
  if (!assets) {
    throw new Error(
      '[Localess] useLocalessAssets() found no asset builder. Install the Localess plugin: app.use(Localess, { origin, spaceId, components }).'
    );
  }
  return assets;
}
