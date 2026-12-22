import { describe, expect, it, vi } from 'vitest';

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

  it('throws for a token other than a Public token, which the browser bundle would hold', () => {
    expect(() => localess({ ...baseOptions, token: 'prv_secrettoken' })).toThrow(
      /^\[@localess\/react\/vite\] localess\(\) puts "token" in the browser bundle: A Preview token/
    );
    expect(() => localess({ ...baseOptions, token: 'mgt_managementtoken' })).toThrow(/Management token/);
    expect(() => localess({ ...baseOptions, token: 'old-token' })).toThrow(/not a Localess API token/);
  });

  it('lets a Preview token through with dangerouslyAllowPreviewTokenInBrowser, warning in the build output', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const options = { ...baseOptions, token: 'prv_secrettoken', version: 'draft' as const, dangerouslyAllowPreviewTokenInBrowser: true };

    expect(() => localess(options)).not.toThrow();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^\[@localess\/react\/vite\] ⚠ localess\(\) "token": A Preview token/));
    warn.mockRestore();
  });

  it("throws for version: 'draft', which a Public token cannot read", () => {
    expect(() => localess({ ...baseOptions, version: 'draft' })).toThrow(/`version: 'draft'` needs a Preview token/);
  });
});
