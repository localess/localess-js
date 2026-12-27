import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  defineLocaless,
  getComponent,
  getFallbackComponent,
  isSyncEnabled,
  localessClient,
  localessSyncOn,
  localessSyncOnChange,
  resolveAsset,
  resolveAssetDownload,
  resolveAssetOriginal,
} from './client.js';

class FakeComponent {}

const SCRIPT_ID = 'localess-js-sync';

/**
 * Frames the page so the Visual Editor environment check passes. The check lives
 * in `@localess/live-preview`, so it is faked at the environment level rather
 * than by stubbing a re-export.
 */
function enterEditorFrame(): void {
  vi.spyOn(window, 'top', 'get').mockReturnValue({} as Window);
}

function syncScript(): HTMLElement | null {
  return document.getElementById(SCRIPT_ID);
}

describe('client', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    syncScript()?.remove();
    delete (window as any).localess;
  });

  it('defineLocaless registers components, and returns nothing', () => {
    const result = defineLocaless({
      origin: 'https://example.com',
      spaceId: 'space-1',
      components: { hero: FakeComponent as any },
    });
    expect(result).toBeUndefined();
    expect(getComponent('hero')).toBe(FakeComponent);
    expect(getComponent('missing')).toBeUndefined();
  });

  it('defineLocaless registers a fallback component', () => {
    defineLocaless({
      origin: 'https://example.com',
      spaceId: 'space-1',
      fallbackComponent: FakeComponent as any,
    });
    expect(getFallbackComponent()).toBe(FakeComponent);
  });

  it('isSyncEnabled is false when enableSync was not passed', () => {
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1' });
    expect(isSyncEnabled()).toBe(false);
  });

  it('localessSyncOn is a no-op when sync is disabled', () => {
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1' });
    const callback = vi.fn();
    localessSyncOn('input', callback);
    expect(callback).not.toHaveBeenCalled();
  });

  it('localessSyncOnChange is a no-op when sync is disabled', () => {
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1' });
    const callback = vi.fn();
    localessSyncOnChange(callback);
    expect(callback).not.toHaveBeenCalled();
  });

  it('defineLocaless with enableSync injects the script and enables sync inside the editor frame', () => {
    enterEditorFrame();
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', enableSync: true });

    expect(syncScript()).not.toBeNull();
    expect(isSyncEnabled()).toBe(true);
  });

  it('defineLocaless passes debug through to the sync script', () => {
    enterEditorFrame();
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', enableSync: true, debug: true });

    expect(syncScript()!.getAttribute('data-debug')).toBe('true');
  });

  it('localessSyncOn subscribes via window.localess once sync is ready', async () => {
    enterEditorFrame();
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', enableSync: true });
    const on = vi.fn();
    (window as any).localess = { on, onChange: vi.fn() };
    syncScript()?.dispatchEvent(new Event('load'));
    const callback = vi.fn();

    localessSyncOn('input', callback);

    await vi.waitFor(() => expect(on).toHaveBeenCalledWith('input', callback));
  });

  it('localessSyncOnChange subscribes via window.localess.onChange once sync is ready', async () => {
    enterEditorFrame();
    defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', enableSync: true });
    const onChange = vi.fn();
    (window as any).localess = { on: vi.fn(), onChange };
    syncScript()?.dispatchEvent(new Event('load'));
    const callback = vi.fn();

    localessSyncOnChange(callback);

    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(callback));
  });
});

describe('configuration message', () => {
  const options = { origin: 'https://example.com', spaceId: 'space-1' };

  beforeEach(() => {
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('localess.config.printed')];
    vi.spyOn(console, 'groupCollapsed').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('defineLocaless prints it once in development, however often the layout runs', () => {
    vi.stubEnv('NODE_ENV', 'development');
    defineLocaless({ ...options, components: { hero: FakeComponent as any }, fallbackComponent: FakeComponent as any });
    defineLocaless({ ...options, components: { hero: FakeComponent as any }, fallbackComponent: FakeComponent as any });

    expect(console.groupCollapsed).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^\[Localess\] @localess\/svelte \S+ configuration$/)
    );
    const body = vi.mocked(console.log).mock.calls[0][0];
    expect(body).toMatch(/ Components +1 registered\n/);
    expect(body).toMatch(/ Fallback +FakeComponent\n/);
    expect(body).toMatch(/ Visual Editor +disabled \(default\)\n/);
    expect(body).not.toMatch(/ (Token|Version|Cache) /);
  });

  it('localessClient prints its own configuration once, without the token or the rows about rendering', () => {
    vi.stubEnv('NODE_ENV', 'development');
    const client = { ...options, token: 'pub_secretvalue', cacheTTL: 60 };
    localessClient(client);
    localessClient(client);

    expect(console.groupCollapsed).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^\[Localess\] @localess\/svelte \S+ client configuration$/)
    );
    const body = vi.mocked(console.log).mock.calls[0][0];
    expect(body).toMatch(/ Token +Public, published content only\n/);
    expect(body).toMatch(/ Cache +1 minute\n/);
    expect(body).not.toMatch(/ (Components|Fallback|Visual Editor) |secretvalue/);
  });

  it("names the fallback by its file where Svelte's hot reload wraps it", () => {
    vi.stubEnv('NODE_ENV', 'development');
    const wrapper = Object.assign(() => undefined, { [Symbol('filename')]: 'src/lib/components/Unknown.svelte' });
    defineLocaless({ ...options, fallbackComponent: wrapper as any });

    expect(vi.mocked(console.log).mock.calls[0][0]).toMatch(/ Fallback +Unknown\n/);
  });

  it('defineLocaless prints nothing when the Vite plugin printed it', () => {
    vi.stubEnv('NODE_ENV', 'development');
    defineLocaless({ ...options, __configPrinted: true } as Parameters<typeof defineLocaless>[0]);

    expect(console.groupCollapsed).not.toHaveBeenCalled();
  });

  it('defineLocaless prints nothing in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    defineLocaless(options);

    expect(console.groupCollapsed).not.toHaveBeenCalled();
  });
});

describe('asset addresses', () => {
  const base = 'https://cms.example.com/api/cdn/v1/spaces/space-1/assets';
  const asset = { kind: 'asset', uri: 'a/b' } as const;

  it('are built from the origin and the space of defineLocaless', () => {
    defineLocaless({ origin: 'https://cms.example.com/', spaceId: 'space-1' });

    expect(resolveAsset(asset)).toBe(`${base}/a%2Fb`);
    expect(resolveAsset(asset, { w: 800 })).toBe(`${base}/a%2Fb?w=800`);
    expect(resolveAssetOriginal(asset)).toBe(`${base}/a%2Fb/original`);
    expect(resolveAssetDownload(asset)).toBe(`${base}/a%2Fb/download`);
  });

  it.each([undefined, { kind: 'asset' }, { kind: 'asset', uri: '' }])('are empty for an empty field: %o', empty => {
    defineLocaless({ origin: 'https://cms.example.com', spaceId: 'space-1' });

    expect(resolveAsset(empty as any)).toBe('');
    expect(resolveAsset(empty as any, { w: 800 })).toBe('');
    expect(resolveAssetOriginal(empty as any)).toBe('');
    expect(resolveAssetDownload(empty as any)).toBe('');
  });

  it('refuse a size that is not a whole number in range', () => {
    expect(() => resolveAsset(asset, { w: 0 })).toThrow(TypeError);
  });

  it('are empty before defineLocaless', async () => {
    vi.resetModules();
    const fresh = await import('./client.js');
    expect(fresh.resolveAsset(asset)).toBe('');
  });
});
