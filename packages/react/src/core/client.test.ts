import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('client', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const baseOptions = {
    origin: 'https://cms.example.com',
    spaceId: 'space-1',
  };

  it('throws when getOrigin is called before defineLocaless', async () => {
    const state = await import('./client.js');
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => state.getOrigin()).toThrow('[Localess] No origin found.');
  });

  it('defineLocaless returns nothing, and sets the origin', async () => {
    const state = await import('./client.js');

    expect(state.defineLocaless(baseOptions)).toBeUndefined();
    expect(state.getOrigin()).toBe(baseOptions.origin);
  });

  describe('in development', () => {
    beforeEach(() => {
      delete (globalThis as Record<symbol, unknown>)[Symbol.for('localess.config.printed')];
      vi.stubEnv('NODE_ENV', 'development');
    });

    afterEach(() => vi.unstubAllEnvs());

    it('defineLocaless prints the configuration once, without the rows of the client', async () => {
      const group = vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {});
      const log = vi.spyOn(console, 'log').mockImplementation(() => {});
      const state = await import('./client.js');
      const UnknownBlock = () => null;
      const options = { ...baseOptions, components: { page: () => null }, fallbackComponent: UnknownBlock, enableSync: true };

      state.defineLocaless(options);
      state.defineLocaless(options);

      expect(group).toHaveBeenCalledTimes(1);
      expect(group.mock.calls[0][0]).toMatch(/^\[Localess\] @localess\/react \S+ configuration$/);
      const [message] = log.mock.calls[0];
      expect(message).toMatch(/ Components +1 registered\n/);
      expect(message).toMatch(/ Fallback +UnknownBlock\n/);
      expect(message).toMatch(/ Visual Editor +enabled\n/);
      expect(message).not.toMatch(/ (Token|Version|Cache) /);
    });

    it('localessClient prints its own configuration once, without the token or the rows about rendering', async () => {
      const group = vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {});
      const log = vi.spyOn(console, 'log').mockImplementation(() => {});
      const state = await import('./client.js');
      const options = { ...baseOptions, token: 'pub_secretvalue', cacheTTL: 60 };

      state.localessClient(options);
      state.localessClient(options);

      expect(group).toHaveBeenCalledTimes(1);
      expect(group.mock.calls[0][0]).toMatch(/^\[Localess\] @localess\/react \S+ client configuration$/);
      const [message] = log.mock.calls[0];
      expect(message).toMatch(/ Token +Public, published content only\n/);
      expect(message).toMatch(/ Version +published \(default\)\n/);
      expect(message).toMatch(/ Cache +1 minute\n/);
      expect(message).not.toMatch(/ (Components|Fallback|Visual Editor) |secretvalue/);
    });

    it('localessClient prints nothing for a token it refuses', async () => {
      const group = vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {});
      const state = await import('./client.js');

      expect(() => state.localessClient({ ...baseOptions, token: 'mgt_secretvalue' })).toThrow('[Localess]');
      expect(group).not.toHaveBeenCalled();
    });

    it('defineLocaless prints nothing when the Vite plugin printed it', async () => {
      const group = vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {});
      const state = await import('./client.js');

      state.defineLocaless({ ...baseOptions, __configPrinted: true } as any);

      expect(group).not.toHaveBeenCalled();
    });
  });

  it('resolveAsset returns no URL before defineLocaless', async () => {
    const state = await import('./client.js');
    expect(state.resolveAsset({ kind: 'asset', uri: 'asset-1' })).toBe('');
  });

  it('resolveAsset builds the asset URL from the initialized origin and spaceId', async () => {
    const state = await import('./client.js');
    state.defineLocaless(baseOptions);

    expect(state.resolveAsset({ kind: 'asset', uri: 'asset-1' } as any)).toBe(
      'https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1'
    );
  });

  it('resolveAsset appends transform params as a query string', async () => {
    const state = await import('./client.js');
    state.defineLocaless(baseOptions);

    expect(state.resolveAsset({ kind: 'asset', uri: 'asset-1' } as any, { w: 800 })).toBe(
      'https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1?w=800'
    );
  });

  it('resolveAssetOriginal builds the passthrough URL with no query string', async () => {
    const state = await import('./client.js');
    state.defineLocaless(baseOptions);

    expect(state.resolveAssetOriginal({ kind: 'asset', uri: 'asset-1' } as any)).toBe(
      'https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1/original'
    );
  });

  it('asset URLs match @localess/client: trailing slashes stripped, the asset id encoded', async () => {
    const state = await import('./client.js');
    state.defineLocaless({ ...baseOptions, origin: 'https://cms.example.com/' });
    const asset = { kind: 'asset', uri: 'a/b' } as any;

    expect(state.resolveAsset(asset)).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/a%2Fb');
    expect(state.resolveAssetOriginal(asset)).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/a%2Fb/original');
    expect(state.resolveAssetDownload(asset)).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/a%2Fb/download');
    expect(state.resolveAsset(asset)).toBe(
      state.localessClient({ ...baseOptions, origin: 'https://cms.example.com/', token: 'pub_token123' }).assetLink(asset)
    );
  });

  it('asset URLs are empty for an empty asset field, as @localess/client builds them', async () => {
    const state = await import('./client.js');
    state.defineLocaless(baseOptions);
    const client = state.localessClient({ ...baseOptions, token: 'pub_token123' });

    for (const asset of [undefined, { kind: 'asset', uri: null }, { kind: 'asset' }, { kind: 'asset', uri: '' }] as any[]) {
      expect(state.resolveAsset(asset)).toBe('');
      expect(state.resolveAsset(asset, { w: 800 })).toBe('');
      expect(state.resolveAssetOriginal(asset)).toBe('');
      expect(state.resolveAssetDownload(asset)).toBe('');
      expect(client.assetLink(asset)).toBe('');
    }
    expect(() => state.resolveAsset(undefined, { w: 0 })).toThrow(TypeError);
  });

  it('resolveAssetDownload builds the attachment URL with no query string', async () => {
    const state = await import('./client.js');
    state.defineLocaless(baseOptions);

    expect(state.resolveAssetDownload({ kind: 'asset', uri: 'asset-1' } as any)).toBe(
      'https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1/download'
    );
  });

  it('defineLocaless populates the component registry, and a later call replaces it entirely', async () => {
    const state = await import('./client.js');
    const ComponentA = () => null;
    const ComponentB = () => null;

    state.defineLocaless({ ...baseOptions, components: { a: ComponentA } });
    expect(state.getComponent('a')).toBe(ComponentA);

    state.defineLocaless({ ...baseOptions, components: { b: ComponentB } });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(state.getComponent('a')).toBeUndefined();
    expect(state.getComponent('b')).toBe(ComponentB);
  });

  it('defineLocaless sets the fallback component', async () => {
    const state = await import('./client.js');
    state.defineLocaless(baseOptions);
    expect(state.getFallbackComponent()).toBeUndefined();

    const Fallback = () => null;
    state.defineLocaless({ ...baseOptions, fallbackComponent: Fallback });
    expect(state.getFallbackComponent()).toBe(Fallback);
  });

  it('returns undefined without logging when a component key is not registered', async () => {
    const state = await import('./client.js');
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(state.getComponent('missing')).toBeUndefined();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('isSyncEnabled is false when enableSync was not passed to defineLocaless', async () => {
    const state = await import('./client.js');
    state.defineLocaless(baseOptions);

    expect(state.isSyncEnabled()).toBe(false);
  });

  it('isSyncEnabled is false when enableSync is true but not running inside an iframe', async () => {
    const state = await import('./client.js');
    state.defineLocaless({ ...baseOptions, enableSync: true });

    // jsdom's default window is not embedded in an iframe (window.top === window.self).
    expect(state.isSyncEnabled()).toBe(false);
  });

  it('isSyncDebug reflects the debug option when sync is enabled', async () => {
    const state = await import('./client.js');
    state.defineLocaless({ ...baseOptions, enableSync: true, debug: true });

    expect(state.isSyncDebug()).toBe(true);
  });

  it('isSyncDebug is false by default', async () => {
    const state = await import('./client.js');
    state.defineLocaless({ ...baseOptions, enableSync: true });

    expect(state.isSyncDebug()).toBe(false);
  });

  it('localessSyncReady resolves even when sync was never enabled', async () => {
    const state = await import('./client.js');
    state.defineLocaless(baseOptions);

    await expect(state.localessSyncReady()).resolves.toBeUndefined();
  });

  it('localessSyncOn is a no-op when sync is disabled', async () => {
    const state = await import('./client.js');
    state.defineLocaless(baseOptions);
    const callback = vi.fn();

    state.localessSyncOn('change', callback);

    expect(callback).not.toHaveBeenCalled();
  });

  it('localessSyncOnChange is a no-op when sync is disabled', async () => {
    const state = await import('./client.js');
    state.defineLocaless(baseOptions);
    const callback = vi.fn();

    state.localessSyncOnChange(callback);

    expect(callback).not.toHaveBeenCalled();
  });

  it('a second defineLocaless call replaces the settings, such as enableSync', async () => {
    const state = await import('./client.js');
    state.defineLocaless(baseOptions);
    expect(state.isSyncConfigured()).toBe(false);

    state.defineLocaless({ ...baseOptions, enableSync: true });

    expect(state.getOrigin()).toBe(baseOptions.origin);
    expect(state.isSyncConfigured()).toBe(true);
  });
});
