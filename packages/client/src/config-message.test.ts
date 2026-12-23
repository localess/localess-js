import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type LocalessConfigMessage, logLocalessConfig } from './config-message.js';

const base: LocalessConfigMessage = {
  sdk: '@localess/react',
  origin: 'https://cms.example.com',
  spaceId: 'space-1',
  token: 'pub_secretvalue',
  components: { registered: 2 },
};

function printed(config: Partial<LocalessConfigMessage> = {}): string {
  const log = vi.fn();
  logLocalessConfig({ ...base, ...config }, log);
  return log.mock.calls[0]?.[0] ?? '';
}

function row(label: string, config: Partial<LocalessConfigMessage> = {}): string | undefined {
  const line = printed(config)
    .split('\n')
    .find(it => it.startsWith(`  ${label} `));
  return line?.slice(label.length + 2).trim();
}

describe('logLocalessConfig', () => {
  beforeEach(() => {
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('localess.config.printed')];
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('prints every setting, with the defaults marked', () => {
    expect(printed()).toBe(
      [
        `[Localess] @localess/react ${__LOCALESS_VERSION__}`,
        '',
        '  Origin          https://cms.example.com',
        '  Space           space-1',
        '  Token           Public, published content only',
        '  Version         published (default)',
        '  Components      2 registered',
        '  Fallback        message naming the schema (default)',
        '  Visual Editor   disabled (default)',
        '  Cache           5 minutes (default)',
        '  Debug           disabled (default)',
        '',
      ].join('\n')
    );
  });

  it('leaves out the rows of the client in a package that sets up rendering alone', () => {
    const { token: _token, ...rendering } = base;
    const log = vi.fn();
    logLocalessConfig(rendering, log);

    expect(log.mock.calls[0][0]).toMatch(/ Components +2 registered\n/);
    expect(log.mock.calls[0][0]).not.toMatch(/ (Token|Version|Cache) /);
  });

  it('leaves out the rows about rendering where only a client is created', () => {
    const { components: _components, ...client } = base;
    const log = vi.fn();
    logLocalessConfig({ ...client, version: 'draft', cacheTTL: false }, log);

    expect(log.mock.calls[0][0]).toBe(
      [
        `[Localess] @localess/react ${__LOCALESS_VERSION__} client`,
        '',
        '  Origin    https://cms.example.com',
        '  Space     space-1',
        '  Token     Public, published content only',
        '  Version   draft',
        '  Cache     disabled',
        '  Debug     disabled (default)',
        '',
      ].join('\n')
    );
  });

  it('marks a missing origin or space, as a plugin prints them before the build fails', () => {
    expect(row('Origin', { origin: undefined as unknown as string })).toBe('⚠ not set');
    expect(row('Space', { spaceId: '' })).toBe('⚠ not set');
  });

  it('does not mark a value that was set, even to the default', () => {
    expect(row('Visual Editor', { enableSync: true })).toBe('enabled');
    expect(row('Visual Editor', { enableSync: false })).toBe('disabled');
    expect(row('Debug', { debug: false })).toBe('disabled');
    expect(row('Version', { version: 'draft' })).toBe('draft');
    expect(row('Cache', { cacheTTL: 300 })).toBe('5 minutes');
  });

  it.each([
    [{ livePreview: true, enableSync: true }, 'enabled, edits show as they are typed'],
    [{ livePreview: undefined, enableSync: true }, 'enabled, the page reloads after a save'],
    [{ livePreview: false, enableSync: false }, 'disabled'],
    [{ livePreview: undefined }, 'disabled (default)'],
  ])('prints which Visual Editor option is on, where a package has two: %o', (config, expected) => {
    expect(row('Visual Editor', config)).toBe(expected);
  });

  it('never prints a token, only its type', () => {
    const text = printed({ token: 'prv_secretvalue' });

    expect(text).not.toContain('secretvalue');
    expect(text).toMatch(/ Token +Preview, can read drafts/);
    expect(row('Token', { token: undefined })).toBe('not set');
    expect(row('Token', { token: 'old-secretvalue' })).toBe('⚠ not a Localess API token');
    expect(row('Token', { token: '', unsetToken: 'not set at build time' })).toBe('not set at build time');
  });

  it.each([
    [{ fallbackComponent: undefined }, 'message naming the schema (default)'],
    [{ fallbackComponent: false as const }, 'disabled: unknown blocks render nothing'],
    [{ fallbackComponent: 'Fallback.tsx' }, 'Fallback.tsx'],
  ])('prints the fallback of %o', (config, expected) => {
    expect(row('Fallback', config)).toBe(expected);
  });

  it.each([
    [{ registered: 0 }, '⚠ none registered: no block has a component to render it'],
    [{ registered: 0, dir: 'src/blocks', files: 12 }, '12 from src/blocks'],
    [{ registered: 3, dir: 'src/blocks', files: 12 }, '12 from src/blocks, 3 set by hand'],
    [{ registered: 0, dir: 'src/blocks', files: 0 }, '⚠ none found in src/blocks: no block has a component to render it'],
    [{ registered: 0, dir: 'src/blocks' }, '⚠ the folder src/blocks does not exist'],
  ])('prints the components of %o', (components, expected) => {
    expect(row('Components', { components })).toBe(expected);
  });

  it.each([
    [{ cacheTTL: false as const }, 'disabled'],
    [{ cacheTTL: 60 }, '1 minute'],
    [{ cacheTTL: 90 }, '90 seconds'],
    [{ cacheTTL: 0 }, '0 seconds'],
    [{ cache: { get: () => undefined, set: () => undefined, has: () => false } as never }, 'your own `cache`'],
    [{ fetchInit: { next: { revalidate: 60 } } }, 'left to `fetchInit`'],
    [{ fetchInit: {} }, '5 minutes (default)'],
  ])('prints the cache of %o', (config, expected) => {
    expect(row('Cache', config)).toBe(expected);
  });

  it('prints the same configuration once, and another one again', () => {
    const log = vi.fn();
    logLocalessConfig(base, log);
    logLocalessConfig({ ...base }, log);
    expect(log).toHaveBeenCalledTimes(1);

    logLocalessConfig({ ...base, enableSync: true }, log);
    expect(log).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['development', undefined, 1],
    ['production', undefined, 0],
    ['test', undefined, 0],
    ['production', true, 1],
  ])('prints to the console with NODE_ENV %s and debug %s: %i time(s)', (env, debug, times) => {
    vi.stubEnv('NODE_ENV', env);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    logLocalessConfig({ ...base, debug });

    expect(log).toHaveBeenCalledTimes(times);
  });

  it.each([
    [true, 'production', 1],
    [true, 'test', 0],
    [false, 'development', 0],
  ])('lets a framework that says development is %s decide, with NODE_ENV %s: %i time(s)', (development, env, times) => {
    vi.stubEnv('NODE_ENV', env);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    logLocalessConfig({ ...base, development });

    expect(log).toHaveBeenCalledTimes(times);
  });

  it('believes a framework that says it is development where there is no `process`', () => {
    vi.stubGlobal('process', undefined);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    logLocalessConfig({ ...base, development: true });

    expect(log).toHaveBeenCalledTimes(1);
  });

  it('stays silent where there is no `process`, as in a browser without a bundler', () => {
    vi.stubGlobal('process', undefined);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    logLocalessConfig(base);

    expect(log).not.toHaveBeenCalled();
  });

  it("stays silent in a Next.js worker, as Next.js's server prints it", () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('IS_NEXT_WORKER', 'true');
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    logLocalessConfig({ ...base, debug: true });

    expect(log).not.toHaveBeenCalled();
  });

  it('prints a collapsed group in a browser, whose title shows a warning inside', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubGlobal('window', {});
    const group = vi.spyOn(console, 'groupCollapsed').mockImplementation(() => undefined);
    const end = vi.spyOn(console, 'groupEnd').mockImplementation(() => undefined);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    logLocalessConfig(base);
    logLocalessConfig({ ...base, components: { registered: 0 } });

    expect(group.mock.calls).toEqual([
      [`[Localess] @localess/react ${__LOCALESS_VERSION__} configuration`],
      [`[Localess] @localess/react ${__LOCALESS_VERSION__} configuration ⚠`],
    ]);
    expect(log.mock.calls[0][0]).toContain('Visual Editor');
    expect(end).toHaveBeenCalledTimes(2);
  });
});
