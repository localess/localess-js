import { beforeEach, describe, expect, it, vi } from 'vitest';

const publicConfig: { localess: Record<string, unknown> } = { localess: {} };
const localessComponents = { Page: { name: 'Page' } };
const localessFallbackComponent = { name: 'Fallback' };
const Localess = { install: vi.fn() };

vi.mock('#app', () => ({
  defineNuxtPlugin: (setup: unknown) => setup,
  useRuntimeConfig: () => ({ public: publicConfig }),
}));
vi.mock('#build/localess-components.mjs', () => ({ localessComponents, localessFallbackComponent }));
vi.mock('@localess/vue', async () => {
  const { localessTokenProblem } = await vi.importActual<typeof import('@localess/vue')>('@localess/vue');
  return { Localess, localessTokenProblem };
});

const { default: plugin } = (await import('./plugin')) as unknown as { default: (nuxtApp: unknown) => void };

function run() {
  const use = vi.fn();
  plugin({ vueApp: { use } });
  return use;
}

describe('runtime plugin', () => {
  beforeEach(() => {
    publicConfig.localess = { origin: 'https://cms.example.com', spaceId: 'space-1', enableSync: false, debug: false };
  });

  it('installs the Vue plugin with the public token and the component registry', () => {
    publicConfig.localess.token = 'pub_publictoken';

    expect(run()).toHaveBeenCalledWith(Localess, expect.objectContaining({ token: 'pub_publictoken', components: localessComponents }));
  });

  it('installs the Vue plugin without a token, so the component registry still exists', () => {
    const use = run();

    expect(use).toHaveBeenCalledWith(Localess, expect.objectContaining({ token: undefined, components: localessComponents }));
  });

  it('passes the fallback component from the generated registry', () => {
    expect(run()).toHaveBeenCalledWith(Localess, expect.objectContaining({ fallbackComponent: localessFallbackComponent }));
  });

  it("marks the configuration as printed, as the module's setup did", () => {
    expect(run()).toHaveBeenCalledWith(Localess, expect.objectContaining({ __configPrinted: true }));
  });

  it('treats the empty string Nuxt stores for an unset token as no token', () => {
    publicConfig.localess.token = '';

    expect(run()).toHaveBeenCalledWith(Localess, expect.objectContaining({ token: undefined }));
  });

  it('throws for a Preview token set at run time, before the Vue plugin is installed', () => {
    publicConfig.localess.token = 'prv_secrettoken';
    const use = vi.fn();

    expect(() => plugin({ vueApp: { use } })).toThrow(/^\[@localess\/nuxt\] `token` \(`NUXT_PUBLIC_LOCALESS_TOKEN`\) .*Preview token/);
    expect(use).not.toHaveBeenCalled();
  });

  it('installs the Vue plugin with a Preview token when dangerouslyAllowPreviewTokenInBrowser is set', () => {
    publicConfig.localess.token = 'prv_secrettoken';
    publicConfig.localess.dangerouslyAllowPreviewTokenInBrowser = true;

    expect(run()).toHaveBeenCalledWith(
      Localess,
      expect.objectContaining({ token: 'prv_secrettoken', dangerouslyAllowPreviewTokenInBrowser: true })
    );
  });
});
