import { describe, expect, it } from 'vitest';

import { localess } from './localess.js';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1' };

describe('localess', () => {
  it('returns the components plugin, the init plugin and the one that prints the configuration', () => {
    const plugins = localess(baseOptions);

    expect(plugins.map(plugin => plugin.name)).toEqual([
      'vite-plugin-localess-components',
      'vite-plugin-localess-init',
      'vite-plugin-localess-config-message',
    ]);
  });

  it('reads no folder without componentsDir', async () => {
    const plugins = localess(baseOptions);
    const ctx = { resolve: async () => null };
    const loaded = await (plugins[0].load as any).call(ctx, '\0virtual:localess-components');

    expect(loaded.code).not.toContain('import.meta.glob');
  });

  it('passes componentsDir, components and fallbackComponent to the components plugin', async () => {
    const plugins = localess({
      ...baseOptions,
      componentsDir: 'app/localess',
      components: { hero: 'Hero.svelte' },
      fallbackComponent: 'Fallback.svelte',
    });
    const ctx = { resolve: async (id: string) => ({ id }) };
    const loaded = await (plugins[0].load as any).call(ctx, '\0virtual:localess-components');

    expect(loaded.code).toContain('"/app/localess/**/*.svelte"');
    expect(loaded.code).toContain('import __manual_component_0__ from "/app/localess/Hero.svelte";');
    expect(loaded.code).toContain('import __fallback_component__ from "/app/localess/Fallback.svelte";');
  });

  it('fails without origin or spaceId when the setup module is loaded, not when svelte-kit sync loads the config', async () => {
    for (const options of [{ ...baseOptions, origin: '' }, { origin: baseOptions.origin } as any]) {
      const init = localess(options)[1];

      await expect((init.load as any)('\0virtual:localess')).rejects.toThrow(
        '[@localess/svelte/vite] localess() requires "origin" and "spaceId".'
      );
    }
  });
});
