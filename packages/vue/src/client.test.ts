import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import {
  defineLocaless,
  getComponent,
  getFallbackComponent,
  getLocalessClient,
  isSyncEnabled,
  localessSyncOn,
  localessSyncOnChange,
  type LocalessVueInitOptions,
  resetClientForTest,
} from './client.js';
const HelloComponent = defineComponent({ render: () => h('div', 'hello') });

const SCRIPT_ID = 'localess-js-sync';

/**
 * happy-dom's browser settings. With script loading off, its default, it fires `error` inside
 * `appendChild`, and a failed sync script tag is removed at once. Instead its fetch of a script never
 * answers, as on a slow network, and each test fires `load` or `error` itself.
 */
const happyDomSettings = (window as unknown as { happyDOM: { settings: any } }).happyDOM.settings;
happyDomSettings.enableJavaScriptEvaluation = true;
happyDomSettings.disableJavaScriptFileLoading = false;
happyDomSettings.fetch.interceptor = { beforeAsyncRequest: () => new Promise(() => undefined) };

/**
 * Frames the page so the Visual Editor environment check passes. That check now
 * lives in `@localess/live-preview`, so it is faked at the environment level
 * rather than by stubbing a re-export.
 */
function enterEditorFrame(): void {
  vi.spyOn(window, 'top', 'get').mockReturnValue({} as Window);
}

function syncScript(): HTMLElement | null {
  return document.getElementById(SCRIPT_ID);
}

describe('defineLocaless in development', () => {
  const options = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' };

  beforeEach(() => {
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('localess.config.printed')];
    vi.stubEnv('NODE_ENV', 'development');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    resetClientForTest();
  });

  it('prints the configuration once, without the token', () => {
    const group = vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {});
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const all = { ...options, components: { hello: HelloComponent }, fallbackComponent: { __name: 'unknown-block' }, enableSync: true };

    defineLocaless(all);
    defineLocaless(all);

    expect(group).toHaveBeenCalledTimes(1);
    expect(group.mock.calls[0][0]).toMatch(/^\[Localess\] @localess\/vue \S+ configuration$/);
    const [message] = log.mock.calls[0];
    expect(message).toMatch(/ Components +1 registered\n/);
    expect(message).toMatch(/ Fallback +unknown-block\n/);
    expect(message).toMatch(/ Visual Editor +enabled\n/);
    expect(message).not.toContain('token123');
  });

  it('prints nothing when @localess/nuxt printed it', () => {
    const group = vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {});

    defineLocaless({ ...options, __configPrinted: true } as LocalessVueInitOptions);

    expect(group).not.toHaveBeenCalled();
  });
});

describe('state', () => {
  beforeEach(() => {
    resetClientForTest();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    syncScript()?.remove();
    delete (window as unknown as { localess?: unknown }).localess;
  });

  it('defineLocaless registers components and returns a client', () => {
    const client = defineLocaless({
      origin: 'https://example.com',
      spaceId: 'space-1',
      token: 'pub_publictoken',
      components: { hero: HelloComponent },
    });
    expect(client).toBeDefined();
    expect(getComponent('hero')).toBe(HelloComponent);
    expect(getComponent('missing')).toBeUndefined();
  });

  it('defineLocaless without a token registers components and creates no client', () => {
    const client = defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', components: { hero: HelloComponent } });
    expect(client).toBeUndefined();
    expect(getComponent('hero')).toBe(HelloComponent);
    expect(() => getLocalessClient()).toThrow(/installed without a `token`/);
  });

  it('defineLocaless registers a fallback component', () => {
    defineLocaless({
      origin: 'https://example.com',
      spaceId: 'space-1',
      token: 'pub_publictoken',
      fallbackComponent: HelloComponent,
    });
    expect(getFallbackComponent()).toBe(HelloComponent);
  });

  it('isSyncEnabled is false when enableSync was not passed', () => {
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', token: 'pub_publictoken' });
    expect(isSyncEnabled()).toBe(false);
  });

  it('localessSyncOn is a no-op when sync is disabled', () => {
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', token: 'pub_publictoken' });
    const callback = vi.fn();
    localessSyncOn('input', callback);
    expect(callback).not.toHaveBeenCalled();
  });

  it('getLocalessClient throws when not initialized', () => {
    expect(() => getLocalessClient()).toThrow(/found no client. Install the Localess plugin/);
  });

  it('isSyncEnabled is true when enableSync is passed and running inside an iframe', () => {
    enterEditorFrame();
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', token: 'pub_publictoken', enableSync: true });
    expect(isSyncEnabled()).toBe(true);
  });

  it('defineLocaless passes debug through to the sync script', () => {
    enterEditorFrame();
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', token: 'pub_publictoken', enableSync: true, debug: true });

    expect(document.getElementById(SCRIPT_ID)!.getAttribute('data-debug')).toBe('true');
  });

  it('defineLocaless logs an error when the sync script fails to load', async () => {
    enterEditorFrame();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', token: 'pub_publictoken', enableSync: true });
    syncScript()?.dispatchEvent(new Event('error'));

    await vi.waitFor(() => expect(errorSpy).toHaveBeenCalledWith('[Localess] Failed to load sync script.', expect.anything()));
  });

  it('localessSyncOn attaches a listener once sync is enabled and ready', async () => {
    enterEditorFrame();
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', token: 'pub_publictoken', enableSync: true });
    window.localess = { version: 'v1', inEditor: true, on: vi.fn(), onChange: vi.fn(), off: vi.fn() };
    syncScript()?.dispatchEvent(new Event('load'));
    const callback = vi.fn();

    localessSyncOn('input', callback);

    await vi.waitFor(() => expect(window.localess?.on).toHaveBeenCalledWith('input', callback));
  });

  it('localessSyncOnChange attaches a listener once sync is enabled and ready', async () => {
    enterEditorFrame();
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', token: 'pub_publictoken', enableSync: true });
    window.localess = { version: 'v1', inEditor: true, on: vi.fn(), onChange: vi.fn(), off: vi.fn() };
    syncScript()?.dispatchEvent(new Event('load'));
    const callback = vi.fn();

    localessSyncOnChange(callback);

    await vi.waitFor(() => expect(window.localess?.onChange).toHaveBeenCalledWith(callback));
  });
});
