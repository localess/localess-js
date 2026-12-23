import { describe, expect, it } from 'vitest';

import { localess } from './localess.js';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_publictoken' };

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
      components: { hero: 'Hero.tsx' },
      fallbackComponent: 'Fallback.tsx',
    });
    const ctx = { resolve: async (id: string) => ({ id }) };
    const loaded = await (plugins[0].load as any).call(ctx, '\0virtual:localess-components');

    expect(loaded.code).toContain('"/app/localess/**/*.{tsx,jsx}"');
    expect(loaded.code).toContain('import __manual_component_0__ from "/app/localess/Hero.tsx";');
    expect(loaded.code).toContain('import __fallback_component__ from "/app/localess/Fallback.tsx";');
  });

  it('throws when origin is missing', () => {
    expect(() => localess({ ...baseOptions, origin: '' })).toThrow(
      '[@localess/react/vite] localess() requires "origin", "spaceId", and "token".'
    );
  });

  it('throws when spaceId is missing', () => {
    const { spaceId: _spaceId, ...rest } = baseOptions as any;
    expect(() => localess(rest)).toThrow('requires "origin", "spaceId", and "token"');
  });

  it('throws when token is missing', () => {
    const { token: _token, ...rest } = baseOptions as any;
    expect(() => localess(rest)).toThrow('requires "origin", "spaceId", and "token"');
  });

  it('throws for a token that cannot fetch content', () => {
    expect(() => localess({ ...baseOptions, token: 'mgt_managementtoken' })).toThrow(
      /^\[@localess\/react\/vite\] localess\(\) "token": A Management token/
    );
    expect(() => localess({ ...baseOptions, token: 'old-token' })).toThrow(/not a Localess API token/);
  });

  it('takes a Public and a Preview token, and drafts with a Preview token only', () => {
    expect(() => localess({ ...baseOptions, token: 'pub_publictoken' })).not.toThrow();
    expect(() => localess({ ...baseOptions, token: 'prv_previewtoken' })).not.toThrow();
    expect(() => localess({ ...baseOptions, token: 'prv_previewtoken', version: 'draft' })).not.toThrow();
    expect(() => localess({ ...baseOptions, token: 'pub_publictoken', version: 'draft' })).toThrow(
      /localess\(\) "token": `version: 'draft'` needs a Preview token/
    );
  });
});
