import { describe, expect, it } from 'vitest';

import { localess } from './localess.js';
import { VIRTUAL_LOCALESS_VUE_COMPONENTS_MODULE_ID } from './vite-plugin-localess-components.js';

const loadRegistry = async (options?: Parameters<typeof localess>[0]) => {
  const [plugin] = localess(options);
  return (plugin.load as any).call({ resolve: async (id: string) => ({ id }) }, `\0${VIRTUAL_LOCALESS_VUE_COMPONENTS_MODULE_ID}`);
};

describe('localess (vue vite plugin)', () => {
  it('returns a single plugin for component registration', () => {
    const plugins = localess({ componentsDir: 'src/components' });
    expect(plugins).toHaveLength(1);
    expect(plugins[0].name).toBe('vite-plugin-localess-vue-components');
  });

  it('reads no folder without componentsDir', async () => {
    const loaded = await loadRegistry();
    expect(loaded.code).not.toContain('import.meta.glob');
  });

  it('passes componentsDir and components to the plugin', async () => {
    const loaded = await loadRegistry({ componentsDir: 'src/components/localess', components: { hero: 'Hero.vue' } });
    expect(loaded.code).toContain('"/src/components/localess/**/*.vue"');
    expect(loaded.code).toContain('import __manual_component_0__ from "/src/components/localess/Hero.vue";');
  });
});
