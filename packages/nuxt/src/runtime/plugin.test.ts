import { beforeEach, describe, expect, it, vi } from 'vitest';

const publicConfig: { localess: Record<string, unknown> } = { localess: {} };
const localessComponents = { Page: { name: 'Page' } };
const localessFallbackComponent = { name: 'Fallback' };
const defineLocaless = vi.fn();

vi.mock('#app', () => ({
  defineNuxtPlugin: (setup: unknown) => setup,
  useRuntimeConfig: () => ({ public: publicConfig }),
}));
vi.mock('#build/localess-components.mjs', () => ({ localessComponents, localessFallbackComponent }));
vi.mock('@localess/vue', () => ({ defineLocaless }));

const { default: plugin } = (await import('./plugin')) as unknown as { default: () => void };

describe('runtime plugin', () => {
  beforeEach(() => {
    defineLocaless.mockClear();
    publicConfig.localess = { origin: 'https://cms.example.com', spaceId: 'space-1', enableSync: true, debug: false };
  });

  it('sets up rendering with the public options and the generated registry, and marks the configuration as printed', () => {
    plugin();

    expect(defineLocaless).toHaveBeenCalledExactlyOnceWith({
      origin: 'https://cms.example.com',
      spaceId: 'space-1',
      enableSync: true,
      debug: false,
      components: localessComponents,
      fallbackComponent: localessFallbackComponent,
      __configPrinted: true,
    });
  });

  it('passes no token on, one of your own in the public runtime config included', () => {
    publicConfig.localess.token = 'pub_publictoken';

    plugin();

    expect(defineLocaless.mock.calls[0][0]).not.toHaveProperty('token');
  });
});
