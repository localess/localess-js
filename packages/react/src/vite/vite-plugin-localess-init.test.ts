import { describe, expect, it } from 'vitest';

import { vitePluginLocalessInit } from './vite-plugin-localess-init.js';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_publictoken' };

describe('vitePluginLocalessInit', () => {
  it('resolves the virtual module id', async () => {
    const plugin = vitePluginLocalessInit(baseOptions);
    const resolved = await (plugin.resolveId as any)('virtual:localess-init');

    expect(resolved).toBe('\0virtual:localess-init');
  });

  it('generates an SSR-graph module using the Public token', async () => {
    const plugin = vitePluginLocalessInit(baseOptions);
    const loaded = await (plugin.load as any)('\0virtual:localess-init', { ssr: true });

    expect(loaded.code).toContain(`import { localessInit } from "@localess/react";`);
    expect(loaded.code).toContain(`import { localessComponents, localessFallbackComponent } from "virtual:localess-components";`);
    expect(loaded.code).toContain('"token":"pub_publictoken"');
    expect(loaded.code).toContain('components: localessComponents, fallbackComponent: localessFallbackComponent, __configPrinted: true');
  });

  it('generates a client-graph module using the same Public token', async () => {
    const plugin = vitePluginLocalessInit(baseOptions);
    const loaded = await (plugin.load as any)('\0virtual:localess-init', { ssr: false });

    expect(loaded.code).toContain('"token":"pub_publictoken"');
  });

  it('generates the same module when the ssr flag is missing', async () => {
    const plugin = vitePluginLocalessInit(baseOptions);
    const loaded = await (plugin.load as any)('\0virtual:localess-init');

    expect(loaded.code).toContain('"token":"pub_publictoken"');
  });

  it('embeds enableSync and other passthrough options', async () => {
    const plugin = vitePluginLocalessInit({ ...baseOptions, enableSync: true, debug: true, cacheTTL: 60 });
    const loaded = await (plugin.load as any)('\0virtual:localess-init', { ssr: true });

    expect(loaded.code).toContain('"enableSync":true');
    expect(loaded.code).toContain('"debug":true');
    expect(loaded.code).toContain('"cacheTTL":60');
  });
});
