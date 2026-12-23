import { describe, expect, it, vi } from 'vitest';

import { localessIntegration } from './localess-integration.js';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1' };

function runConfigSetup(integration: ReturnType<typeof localessIntegration>, config: { output?: string } = {}) {
  const updateConfig = vi.fn();
  const injectScript = vi.fn();
  const addDevToolbarApp = vi.fn();
  const addMiddleware = vi.fn();

  (integration.hooks['astro:config:setup'] as any)({ updateConfig, injectScript, addDevToolbarApp, addMiddleware, config });

  return { updateConfig, injectScript, addDevToolbarApp, addMiddleware };
}

describe('localessIntegration', () => {
  it('has the expected integration name', () => {
    expect(localessIntegration(baseOptions).name).toBe('@localess/astro');
  });

  it('throws when origin or spaceId is missing', () => {
    expect(() => localessIntegration({ ...baseOptions, origin: '' })).toThrow(/`origin` and `spaceId` are required/);
    expect(() => localessIntegration({ ...baseOptions, spaceId: undefined as any })).toThrow(/`origin` and `spaceId` are required/);
  });

  it('defines what asset URLs start with, for the server and the browser', () => {
    const { updateConfig } = runConfigSetup(localessIntegration({ ...baseOptions, origin: 'https://cms.example.com//' }));

    expect(updateConfig.mock.calls[0][0].vite.define).toEqual({
      __LOCALESS_ASTRO_ASSET_PATH__: '"https://cms.example.com/api/cdn/v1/spaces/space-1/assets/"',
    });
  });

  it('puts no token of an old configuration in the generated code', async () => {
    const options = { ...baseOptions, token: 'prv_secrettoken', livePreview: true, componentsDir: 'src/components/localess' };
    const { updateConfig, injectScript, addMiddleware, addDevToolbarApp } = runConfigSetup(localessIntegration(options), {
      output: 'server',
    });
    const { define, plugins } = updateConfig.mock.calls[0][0].vite;
    const modules: string[] = [];
    for (const [plugin, id] of [
      [plugins[0], '\0virtual:localess-options'],
      [plugins[1], '\0virtual:import-localess-components'],
    ]) {
      modules.push((await plugin.load.call({ resolve: async (path: string) => ({ id: path }) }, id)).code);
    }

    expect(modules[0]).toBe('export default {"spaceId":"space-1"}');
    expect(JSON.stringify([define, modules, injectScript.mock.calls, addMiddleware.mock.calls, addDevToolbarApp.mock.calls])).not.toContain(
      'secrettoken'
    );
  });

  it('passes the component options to the registry plugin, and reads no folder without componentsDir', async () => {
    const registryCode = async (options: Record<string, unknown>) => {
      const { updateConfig } = runConfigSetup(localessIntegration({ ...baseOptions, ...options }));
      const plugin = updateConfig.mock.calls[0][0].vite.plugins.find((p: any) => p.name === 'vite-plugin-import-localess-components');
      return (await plugin.load.call({ resolve: async (id: string) => ({ id }) }, '\0virtual:import-localess-components')).code as string;
    };

    expect(await registryCode({})).not.toContain('import.meta.glob');
    const code = await registryCode({
      componentsDir: 'src/components/localess',
      components: { hero: 'Hero' },
      fallbackComponent: 'Fallback',
    });
    expect(code).toContain('"/src/components/localess/**/*.astro"');
    expect(code).toContain('import __manual_component_0__ from "/src/components/localess/Hero.astro";');
    expect(code).toContain('import __fallback_component__ from "/src/components/localess/Fallback.astro";');
  });

  it('registers the dev toolbar app', () => {
    const integration = localessIntegration(baseOptions);
    const { addDevToolbarApp } = runConfigSetup(integration);

    expect(addDevToolbarApp).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'localess', name: 'Localess', entrypoint: '@localess/astro/toolbarApp' })
    );
  });

  it('injects the reload-on-save script when enableSync is true and livePreview is false', () => {
    const integration = localessIntegration({ ...baseOptions, enableSync: true });
    const { injectScript, addMiddleware } = runConfigSetup(integration);

    const pageScripts = injectScript.mock.calls.filter(([stage]) => stage === 'page').map(([, code]) => code);
    expect(pageScripts.some(code => code.includes('window.location.reload'))).toBe(true);
    expect(addMiddleware).not.toHaveBeenCalled();
  });

  describe('enableSync reload script against a simulated Visual Editor', () => {
    /**
     * Runs the injected page script with the sync script stubbed out, and returns the
     * listener it registered plus a reload spy. The import is swapped for a stub because the
     * real loader needs a browser iframe.
     */
    async function runEnableSyncScript() {
      const { injectScript } = runConfigSetup(localessIntegration({ ...baseOptions, enableSync: true }));
      const [, code] = injectScript.mock.calls.find(([stage]) => stage === 'page')!;
      const listeners: Array<{ events: string[] | null; cb: (event: unknown) => void }> = [];
      const reload = vi.fn();
      const fakeWindow = {
        localess: {
          on: (events: string[], cb: (event: unknown) => void) => listeners.push({ events, cb }),
          onChange: (cb: (event: unknown) => void) => listeners.push({ events: null, cb }),
        },
        location: { reload },
      };
      const body = code.replace(/import \{ loadLocalessSync \} from "@localess\/astro";/, '');
      await new Function('window', 'loadLocalessSync', `return (async () => { ${body}; await Promise.resolve(); })();`)(fakeWindow, () =>
        Promise.resolve()
      );
      await Promise.resolve();
      const dispatch = (type: string) => {
        for (const listener of listeners) {
          if (listener.events === null ? type === 'input' || type === 'change' : listener.events.includes(type)) listener.cb({ type });
        }
      };
      return { dispatch, reload };
    }

    it('does not reload on the change the editor sends right after connecting', async () => {
      vi.useFakeTimers();
      try {
        const { dispatch, reload } = await runEnableSyncScript();

        dispatch('pong');
        dispatch('change');
        dispatch('input');
        vi.advanceTimersByTime(2000);

        expect(reload).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it.each(['save', 'publish', 'unpublish'])('reloads once, debounced, after %s', async type => {
      vi.useFakeTimers();
      try {
        const { dispatch, reload } = await runEnableSyncScript();

        dispatch(type);
        dispatch(type);
        vi.advanceTimersByTime(499);
        expect(reload).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);

        expect(reload).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('a sync script that fails to load', () => {
    /** Runs a page script with its imports swapped for stubs, and a loader that rejects. */
    async function runPageScriptWithFailedLoad(options: Partial<Parameters<typeof localessIntegration>[0]>, config?: object) {
      const { injectScript } = runConfigSetup(localessIntegration({ ...baseOptions, ...options }), config);
      const [, code] = injectScript.mock.calls.find(([stage]) => stage === 'page')!;
      const body = code.replace(/import \{[^}]*\} from "@localess\/astro";/, '');
      const failure = new Event('error');
      await new Function(
        'window',
        'loadLocalessSync',
        'handleLocalessMessage',
        `return (async () => { ${body}; await Promise.resolve(); })();`
      )({}, () => Promise.reject(failure), vi.fn());
      await Promise.resolve();
      return failure;
    }

    it.each([
      ['enableSync', { enableSync: true }, undefined],
      ['livePreview', { livePreview: true }, { output: 'server' }],
    ])('is logged, not left as an unhandled rejection, with %s', async (_, options, config) => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      try {
        const failure = await runPageScriptWithFailedLoad(options, config);

        await vi.waitFor(() => expect(error).toHaveBeenCalledWith('[Localess] Failed to load sync script.', failure));
      } finally {
        error.mockRestore();
      }
    });
  });

  it('injects the live-preview script and registers middleware when livePreview is true under SSR output', () => {
    const integration = localessIntegration({ ...baseOptions, livePreview: true });
    const { injectScript, addMiddleware } = runConfigSetup(integration, { output: 'server' });

    const pageScripts = injectScript.mock.calls.filter(([stage]) => stage === 'page').map(([, code]) => code);
    expect(pageScripts.some(code => code.includes('handleLocalessMessage'))).toBe(true);
    expect(addMiddleware).toHaveBeenCalledWith(expect.objectContaining({ entrypoint: '@localess/astro/middleware', order: 'pre' }));
  });

  it('passes debug through to the injected sync script loader', () => {
    const quiet = runConfigSetup(localessIntegration({ ...baseOptions, enableSync: true }));
    const debug = runConfigSetup(localessIntegration({ ...baseOptions, enableSync: true, debug: true }));
    const pageScript = (injectScript: typeof quiet.injectScript) =>
      injectScript.mock.calls
        .filter(([stage]) => stage === 'page')
        .map(([, code]) => code)
        .join('\n');

    expect(pageScript(quiet.injectScript)).toContain("{ debug: false, sdk: '@localess/astro' }");
    expect(pageScript(debug.injectScript)).toContain("{ debug: true, sdk: '@localess/astro' }");
  });

  it('throws when livePreview is true but output is not server', () => {
    const integration = localessIntegration({ ...baseOptions, livePreview: true });

    expect(() => runConfigSetup(integration, { output: 'static' })).toThrow(/output.*server|server.*output/i);
  });
});
