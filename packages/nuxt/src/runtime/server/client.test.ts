import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const runtimeConfig: { localess: Record<string, unknown>; public: { localess: Record<string, unknown> } } = {
  localess: {},
  public: { localess: {} },
};

vi.mock('#imports', () => ({ useRuntimeConfig: () => runtimeConfig }));

const localessClient = vi.fn((_options: Record<string, unknown>) => ({ getLinks: vi.fn() }));
vi.mock('@localess/vue', () => ({ localessClient: (options: Record<string, unknown>) => localessClient(options) }));

const { resetServerClientForTest, useLocalessServerClient } = await import('./client');

describe('useLocalessServerClient', () => {
  beforeEach(() => {
    resetServerClientForTest();
    localessClient.mockClear();
    runtimeConfig.localess = { token: 'prv_secrettoken' };
    runtimeConfig.public.localess = { origin: 'https://cms.example.com', spaceId: 'space-1', debug: false };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds a client from the server-only token', () => {
    useLocalessServerClient();

    expect(localessClient).toHaveBeenCalledWith(
      expect.objectContaining({ token: 'prv_secrettoken', origin: 'https://cms.example.com', spaceId: 'space-1' })
    );
  });

  it('leaves the configuration message to the module, which printed it', () => {
    useLocalessServerClient();

    expect(localessClient).toHaveBeenCalledWith(expect.objectContaining({ __configPrinted: true }));
  });

  it('memoises the client across calls', () => {
    const first = useLocalessServerClient();
    const second = useLocalessServerClient();

    expect(first).toBe(second);
    expect(localessClient).toHaveBeenCalledTimes(1);
  });

  it('forwards cacheTTL from the private config', () => {
    runtimeConfig.localess.cacheTTL = 60;

    useLocalessServerClient();

    expect(localessClient).toHaveBeenCalledWith(expect.objectContaining({ cacheTTL: 60 }));
  });

  it('forwards cacheTTL false, which a NUXT_LOCALESS_CACHE_TTL=false variable arrives as', () => {
    runtimeConfig.localess.cacheTTL = false;

    useLocalessServerClient();

    expect(localessClient).toHaveBeenCalledWith(expect.objectContaining({ cacheTTL: false }));
  });

  it('uses the default cacheTTL, silently, when it is unset', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    runtimeConfig.localess.cacheTTL = '';

    useLocalessServerClient();

    expect(localessClient).toHaveBeenCalledWith(expect.objectContaining({ cacheTTL: undefined }));
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it.each(['abc', true, -5])('warns and uses the default when cacheTTL is %j', value => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    runtimeConfig.localess.cacheTTL = value;

    useLocalessServerClient();

    expect(localessClient).toHaveBeenCalledWith(expect.objectContaining({ cacheTTL: undefined }));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(`Ignoring cacheTTL ${JSON.stringify(value)}`));
    warn.mockRestore();
  });

  it('forwards version from the private config', () => {
    runtimeConfig.localess.version = 'draft';

    useLocalessServerClient();

    expect(localessClient).toHaveBeenCalledWith(expect.objectContaining({ version: 'draft' }));
  });

  it('reads published content, silently, when version is unset, which Nuxt stores as an empty string', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    runtimeConfig.localess.version = '';

    useLocalessServerClient();

    expect(localessClient).toHaveBeenCalledWith(expect.objectContaining({ version: undefined }));
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it.each(['drafts', 'Draft', true])('warns and reads published content when version is %j', value => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    runtimeConfig.localess.version = value;

    useLocalessServerClient();

    expect(localessClient).toHaveBeenCalledWith(expect.objectContaining({ version: undefined }));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(`Ignoring version ${JSON.stringify(value)}`));
    warn.mockRestore();
  });

  it('throws a message naming token when it is missing', () => {
    runtimeConfig.localess = {};

    expect(() => useLocalessServerClient()).toThrow('No `token` configured');
  });

  it('throws when called in the browser, naming the cause', () => {
    vi.stubGlobal('window', {});

    expect(() => useLocalessServerClient()).toThrow(/called in the browser/);
  });

  it('does not construct a client when called in the browser', () => {
    vi.stubGlobal('window', {});

    expect(() => useLocalessServerClient()).toThrow();
    expect(localessClient).not.toHaveBeenCalled();
  });
});

describe('runtimeConfig coercion', () => {
  beforeEach(() => {
    resetServerClientForTest();
    localessClient.mockClear();
    runtimeConfig.localess = { token: 'prv_secrettoken' };
    runtimeConfig.public.localess = { origin: 'https://cms.example.com', spaceId: 'space-1' };
  });

  it('drops the empty string Nuxt substitutes for an unset cacheTTL', () => {
    runtimeConfig.localess.cacheTTL = '';

    useLocalessServerClient();

    expect(localessClient).toHaveBeenCalledWith(expect.objectContaining({ cacheTTL: undefined }));
  });

  it('preserves an explicit cacheTTL of false', () => {
    runtimeConfig.localess.cacheTTL = false;

    useLocalessServerClient();

    expect(localessClient).toHaveBeenCalledWith(expect.objectContaining({ cacheTTL: false }));
  });
});
