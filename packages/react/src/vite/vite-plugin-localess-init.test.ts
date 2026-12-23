import { describe, expect, it } from 'vitest';

import { vitePluginLocalessInit } from './vite-plugin-localess-init.js';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1' };

describe('vitePluginLocalessInit', () => {
  it('resolves the virtual module id', async () => {
    const plugin = vitePluginLocalessInit(baseOptions);
    const resolved = await (plugin.resolveId as any)('virtual:localess-init');

    expect(resolved).toBe('\0virtual:localess-init');
  });

  it('generates the same module for the server and the browser', async () => {
    const plugin = vitePluginLocalessInit(baseOptions);
    const server = await (plugin.load as any)('\0virtual:localess-init', { ssr: true });
    const browser = await (plugin.load as any)('\0virtual:localess-init', { ssr: false });

    expect(server.code).toBe(browser.code);
    expect(server.code).toContain(`import { localessInit } from "@localess/react";`);
    expect(server.code).toContain(`import { localessComponents, localessFallbackComponent } from "virtual:localess-components";`);
    expect(server.code).toContain('components: localessComponents, fallbackComponent: localessFallbackComponent, __configPrinted: true');
  });

  it('writes the options it knows, and never a token passed by mistake', async () => {
    const plugin = vitePluginLocalessInit({ ...baseOptions, enableSync: true, debug: true, token: 'prv_secrettoken' } as any);
    const loaded = await (plugin.load as any)('\0virtual:localess-init');

    expect(loaded.code).toContain('{"origin":"https://cms.example.com","spaceId":"space-1","debug":true,"enableSync":true}');
    expect(loaded.code).not.toContain('token');
  });
});
