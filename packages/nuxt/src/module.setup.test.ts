import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const loggerLog = vi.fn();

const kit = {
  addComponent: vi.fn(),
  addDevServerHandler: vi.fn(),
  addImports: vi.fn(),
  addPlugin: vi.fn(),
  addTemplate: vi.fn(),
  createResolver: () => ({ resolve: (p: string) => `/resolved${p.replace(/^\./, '')}` }),
  defineNuxtModule: (definition: any) => definition,
  isIgnored: vi.fn((path: string) => /[\\/]-[^\\/]*$/.test(path)),
  resolveAlias: (path: string, alias: Record<string, string>) => path.replace(/^~(?=\/)/, alias['~']),
  updateTemplates: vi.fn(),
  useLogger: () => ({ log: loggerLog }),
};

vi.mock('@nuxt/kit', () => kit);

const moduleDefinition = (await import('./module')).default as any;

function createNuxt() {
  return {
    options: {
      alias: { '~': '/app' },
      build: { transpile: [] as unknown[] },
      dev: true,
      rootDir: '/app',
      srcDir: '/app',
      runtimeConfig: { public: {} } as Record<string, any>,
      vite: {} as Record<string, any>,
    },
    hook: vi.fn(),
  };
}

async function setup(options: Record<string, unknown>) {
  const nuxt = createNuxt();
  const merged = { ...moduleDefinition.defaults, ...options };
  await moduleDefinition.setup(merged, nuxt);
  return nuxt;
}

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1' };

describe('module setup — token placement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('puts the public token in runtimeConfig.public.localess', async () => {
    const nuxt = await setup({ ...baseOptions, token: 'pub_publictoken' });

    expect(nuxt.options.runtimeConfig.public.localess.token).toBe('pub_publictoken');
  });

  it('keeps serverToken out of runtimeConfig.public entirely', async () => {
    const nuxt = await setup({ ...baseOptions, token: 'pub_publictoken', serverToken: 'prv_secrettoken' });

    expect(nuxt.options.runtimeConfig.localess.serverToken).toBe('prv_secrettoken');
    expect(JSON.stringify(nuxt.options.runtimeConfig.public)).not.toContain('prv_secrettoken');
  });

  it('puts version in the private runtime config only', async () => {
    const nuxt = await setup({ ...baseOptions, serverToken: 'prv_secrettoken', version: 'draft' });

    expect(nuxt.options.runtimeConfig.localess.version).toBe('draft');
    expect(nuxt.options.runtimeConfig.public.localess).not.toHaveProperty('version');
  });

  it('never writes serverToken into public even when it is the only token', async () => {
    const nuxt = await setup({ ...baseOptions, serverToken: 'prv_secrettoken' });

    expect(JSON.stringify(nuxt.options.runtimeConfig.public)).not.toContain('prv_secrettoken');
  });

  it('does not warn when only serverToken is set', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const nuxt = await setup({ ...baseOptions, serverToken: 'prv_secrettoken' });

    expect(warn).not.toHaveBeenCalled();
    expect(nuxt.options.runtimeConfig.public.localess.token).toBeUndefined();
  });

  it('does not warn when a public token is set', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await setup({ ...baseOptions, token: 'pub_publictoken' });

    expect(warn).not.toHaveBeenCalled();
  });

  it('warns, without failing, when neither token is set at build time', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const nuxt = await setup(baseOptions);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('NUXT_LOCALESS_SERVER_TOKEN'));
    expect(nuxt.options.runtimeConfig.localess).toHaveProperty('serverToken');
    expect(nuxt.options.runtimeConfig.public.localess).toHaveProperty('token');
  });

  it('fails when origin or spaceId is missing', async () => {
    await expect(setup({ spaceId: 'space-1', token: 'pub_t' })).rejects.toThrow(/origin/);
    await expect(setup({ origin: 'https://cms.example.com', token: 'pub_t' })).rejects.toThrow(/spaceId/);
  });
});

describe('module setup — configuration message', () => {
  let dir: string;

  beforeEach(async () => {
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('localess.config.printed')];
    vi.clearAllMocks();
    vi.stubEnv('VITEST', '');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    dir = await mkdtemp(join(tmpdir(), 'localess-nuxt-'));
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await rm(dir, { recursive: true, force: true });
  });

  async function printed(options: Record<string, unknown>, nuxtOptions: Record<string, unknown> = {}): Promise<string | undefined> {
    const nuxt = createNuxt();
    Object.assign(nuxt.options, nuxtOptions);
    await moduleDefinition.setup({ ...moduleDefinition.defaults, ...baseOptions, ...options }, nuxt);
    for (const [name, callback] of nuxt.hook.mock.calls) if (name === 'build:before') await callback();
    return loggerLog.mock.calls[0]?.[0];
  }

  it('prints both token types, never their values, and the registered components', async () => {
    await writeFile(join(dir, 'Hero.vue'), '');
    await writeFile(join(dir, 'Chart.server.vue'), '');

    const message = await printed({
      token: 'pub_publictoken',
      serverToken: 'prv_secrettoken',
      componentsDir: dir,
      components: { card: 'Hero.vue' },
      fallbackComponent: false,
      enableSync: true,
    });

    expect(message).toMatch(/^\[Localess\] @localess\/nuxt /);
    expect(message).toMatch(/ Token +Public, published content only\n/);
    expect(message).toMatch(/ Server token +Preview, can read drafts\n/);
    expect(message).toContain(`1 from ${dir}, 1 set by hand`);
    expect(message).toContain('disabled: unknown blocks render nothing');
    expect(message).toMatch(/ Visual Editor +enabled\n/);
    expect(message).toMatch(/ Debug +disabled \(default\)\n/);
    expect(message).not.toMatch(/publictoken|secrettoken/);
  });

  it('says a build cannot see a token set at run time', async () => {
    expect(await printed({ serverToken: 'prv_secrettoken' }, { dev: false })).toMatch(/ Token +not set at build time\n/);
  });

  it('warns about a componentsDir that does not exist', async () => {
    const missing = join(dir, 'missing');

    expect(await printed({ componentsDir: missing })).toContain(`⚠ the folder ${missing} does not exist`);
  });

  it('prints nothing for `nuxt prepare` and in Vitest', async () => {
    expect(await printed({}, { _prepare: true })).toBeUndefined();
    vi.stubEnv('VITEST', 'true');
    expect(await printed({})).toBeUndefined();
  });
});

describe('module setup — token types', () => {
  it('fails the build for a Preview token as `token`, which the browser reads', async () => {
    await expect(setup({ ...baseOptions, token: 'prv_secrettoken' })).rejects.toThrow(/^\[@localess\/nuxt\] `token` .*Preview token/);
  });

  it('fails the build for a Management token or an unprefixed value in either option', async () => {
    await expect(setup({ ...baseOptions, token: 'mgt_managementtoken' })).rejects.toThrow(/`token` .*Management token/);
    await expect(setup({ ...baseOptions, serverToken: 'mgt_managementtoken' })).rejects.toThrow(/`serverToken`: .*Management token/);
    await expect(setup({ ...baseOptions, serverToken: 'old-token' })).rejects.toThrow(/`serverToken`: .*not a Localess API token/);
  });

  it('fails the build for drafts read with a Public `serverToken`', async () => {
    await expect(setup({ ...baseOptions, serverToken: 'pub_publictoken', version: 'draft' })).rejects.toThrow(
      /`serverToken`: `version: 'draft'` needs a Preview token/
    );
  });

  it('lets a Preview `token` through with dangerouslyAllowPreviewTokenInBrowser, warning in the build output', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const nuxt = await setup({ ...baseOptions, token: 'prv_secrettoken', dangerouslyAllowPreviewTokenInBrowser: true });

    expect(nuxt.options.runtimeConfig.public.localess).toMatchObject({
      token: 'prv_secrettoken',
      dangerouslyAllowPreviewTokenInBrowser: true,
    });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^\[@localess\/nuxt\] ⚠ `token`: A Preview token .*never on a public site/));
    warn.mockRestore();
  });

  it('still fails the build for a Management `token` with dangerouslyAllowPreviewTokenInBrowser', async () => {
    await expect(setup({ ...baseOptions, token: 'mgt_managementtoken', dangerouslyAllowPreviewTokenInBrowser: true })).rejects.toThrow(
      /Management token/
    );
  });

  it('accepts a Public or Preview `serverToken`', async () => {
    await expect(setup({ ...baseOptions, serverToken: 'pub_publictoken' })).resolves.toBeDefined();
    await expect(setup({ ...baseOptions, serverToken: 'prv_secrettoken', version: 'draft' })).resolves.toBeDefined();
  });
});

describe('module setup — wiring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registers the runtime plugin', async () => {
    await setup({ ...baseOptions, token: 'pub_publictoken' });

    expect(kit.addPlugin).toHaveBeenCalledWith('/resolved/runtime/plugin');
  });

  it('aliases #localess/server in both the app and nitro graphs', async () => {
    const nuxt = await setup({ ...baseOptions, token: 'pub_publictoken' });

    expect(nuxt.options.alias['#localess/server']).toBe('/resolved/runtime/server/index');
    expect(nuxt.hook).toHaveBeenCalledWith('nitro:config', expect.any(Function));
  });

  it('auto-imports useLocaless and auto-registers LocalessDocument', async () => {
    await setup({ ...baseOptions, token: 'pub_publictoken' });

    expect(kit.addImports).toHaveBeenCalledWith(expect.objectContaining({ name: 'useLocaless', from: '@localess/vue' }));
    for (const name of ['findLink', 'findReference', 'findAsset', 'useLocalessAssets']) {
      expect(kit.addImports).toHaveBeenCalledWith(expect.objectContaining({ name, from: '@localess/vue' }));
    }
    expect(kit.addComponent).toHaveBeenCalledWith(expect.objectContaining({ name: 'LocalessDocument', filePath: '@localess/vue' }));
  });

  it('keeps the component options out of runtimeConfig entirely: they are applied when the registry is generated', async () => {
    const nuxt = await setup({ ...baseOptions, token: 'pub_publictoken', componentsDir: '~/components/localess' });

    expect(JSON.stringify(nuxt.options.runtimeConfig)).not.toContain('components');
  });

  it('transpiles @localess/vue', async () => {
    const nuxt = await setup({ ...baseOptions, token: 'pub_publictoken' });

    expect(nuxt.options.build.transpile).toContain('@localess/vue');
  });
});

describe('module setup — devtools', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registers the dev route and a DevTools tab in dev', async () => {
    const nuxt = await setup({ ...baseOptions, token: 'pub_publictoken' });

    expect(kit.addDevServerHandler).toHaveBeenCalledWith(expect.objectContaining({ route: '/__localess' }));
    expect(nuxt.hook).toHaveBeenCalledWith('devtools:customTabs', expect.any(Function));
  });

  it('registers nothing outside dev', async () => {
    const nuxt = createNuxt();
    nuxt.options.dev = false;
    await moduleDefinition.setup({ ...moduleDefinition.defaults, ...baseOptions, token: 'pub_publictoken' }, nuxt);

    expect(kit.addDevServerHandler).not.toHaveBeenCalled();
    expect(nuxt.hook).not.toHaveBeenCalledWith('devtools:customTabs', expect.any(Function));
  });

  it('can be turned off with devtools: false', async () => {
    await setup({ ...baseOptions, token: 'pub_publictoken', devtools: false });

    expect(kit.addDevServerHandler).not.toHaveBeenCalled();
  });

  it('pushes a tab pointing at the dev route', async () => {
    const nuxt = await setup({ ...baseOptions, token: 'pub_publictoken' });
    const push = nuxt.hook.mock.calls.find((call: unknown[]) => call[0] === 'devtools:customTabs')![1] as (tabs: unknown[]) => void;
    const tabs: unknown[] = [];
    push(tabs);

    expect(tabs).toEqual([expect.objectContaining({ name: 'localess', title: 'Localess', view: { type: 'iframe', src: '/__localess' } })]);
  });
});

describe('module setup — component registry', () => {
  let dir: string;

  beforeEach(async () => {
    vi.restoreAllMocks();
    kit.addTemplate.mockClear();
    kit.updateTemplates.mockClear();
    dir = await mkdtemp(join(tmpdir(), 'localess-nuxt-'));
    await mkdir(join(dir, 'blocks'));
    await mkdir(join(dir, 'sections'));
    await writeFile(join(dir, 'blocks', 'Hero.vue'), '');
    await writeFile(join(dir, 'sections', 'Hero.vue'), '');
    return () => rm(dir, { recursive: true, force: true });
  });

  const specifier = (path: string) => JSON.stringify(path.replace(/\\/g, '/'));

  async function registryContents(options: Record<string, unknown>, nuxt = createNuxt()): Promise<string> {
    await moduleDefinition.setup(
      { ...moduleDefinition.defaults, ...baseOptions, serverToken: 'prv_s', componentsDir: dir, ...options },
      nuxt
    );
    const template = kit.addTemplate.mock.calls.map(([t]) => t).find(t => t.filename === 'localess-components.mjs');
    return template.getContents();
  }

  function hook(nuxt: ReturnType<typeof createNuxt>, name: string): (...args: any[]) => any {
    return nuxt.hook.mock.calls.find((call: unknown[]) => call[0] === name)?.[1] as (...args: any[]) => any;
  }

  it('reads no folder without componentsDir, and leaves Nuxt components alone', async () => {
    const nuxt = createNuxt();

    const code = await registryContents({ componentsDir: undefined }, nuxt);

    expect(code).not.toContain('__component_0__');
    expect(hook(nuxt, 'components:extend')).toBeUndefined();
  });

  it('warns at build time about two files with one name, naming both', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const code = await registryContents({});

    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0][0]).toContain(`"Hero": ${join('blocks', 'Hero.vue')} is used, ${join('sections', 'Hero.vue')} is ignored`);
    expect(code).toContain('blocks/Hero.vue');
    expect(code).not.toContain('sections/Hero.vue');
  });

  it('skips stories and the files Nuxt ignores', async () => {
    await writeFile(join(dir, 'Page.story.vue'), '');
    await writeFile(join(dir, '-Draft.vue'), '');
    await writeFile(join(dir, 'Page.vue'), '');

    const code = await registryContents({ components: { Hero: 'blocks/Hero.vue' } });

    expect(code).toContain(specifier(join(dir, 'Page.vue')));
    expect(code).not.toContain('Page.story.vue');
    expect(code).not.toContain('-Draft.vue');
  });

  it('warns about a server component and leaves it out', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await writeFile(join(dir, 'Chart.server.vue'), '');

    const code = await registryContents({ components: { Hero: 'blocks/Hero.vue' } });

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Chart.server.vue'));
    expect(code).not.toContain('Chart.server.vue');
  });

  it('resolves components entries against the project root without componentsDir', async () => {
    const nuxt = createNuxt();
    nuxt.options.rootDir = dir;

    const code = await registryContents({ componentsDir: undefined, components: { Hero: 'sections/Hero.vue' } }, nuxt);

    expect(code).toContain(`import __component_0__ from ${specifier(join(dir, 'sections', 'Hero.vue'))};`);
  });

  it('imports the fallback component and leaves it out of the registry', async () => {
    await writeFile(join(dir, 'Fallback.vue'), '');

    const code = await registryContents({ fallbackComponent: 'Fallback.vue', components: { Hero: 'sections/Hero.vue' } });

    expect(code).toContain(`import __fallback_component__ from ${specifier(join(dir, 'Fallback.vue'))};`);
    expect(code).not.toContain('"Fallback"');
  });

  it('passes a false fallback on, and registers the folder', async () => {
    const code = await registryContents({ fallbackComponent: false, components: { Hero: 'sections/Hero.vue' } });

    expect(code).toContain('const localessFallbackComponent = false;');
    expect(code).toContain('sections');
  });

  it('fails the build when the fallback component does not exist', async () => {
    await expect(setup({ ...baseOptions, serverToken: 'prv_s', componentsDir: dir, fallbackComponent: 'Missing.vue' })).rejects.toThrow(
      /fallbackComponent.*Missing\.vue/
    );
  });

  it('fails the build when a components entry does not exist', async () => {
    await expect(setup({ ...baseOptions, serverToken: 'prv_s', componentsDir: dir, components: { Hero: 'Missing.vue' } })).rejects.toThrow(
      '[@localess/nuxt] components.Hero: "Missing.vue" does not exist'
    );
  });

  it('does not warn when a components entry takes the name', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await registryContents({ components: { Hero: 'sections/Hero.vue' } });

    expect(warn).not.toHaveBeenCalled();
  });

  it("removes the folder's files from Nuxt's own components, and only those", async () => {
    const nuxt = createNuxt();
    await registryContents({}, nuxt);
    const components = [
      { pascalName: 'LocalessRichText', filePath: join(dir, 'RichText.vue') },
      { pascalName: 'LocalessBlocksHero', filePath: join(dir, 'blocks', 'Hero.vue') },
      { pascalName: 'AppHeader', filePath: '/app/app/components/AppHeader.vue' },
      { pascalName: 'LocalessDocument', filePath: '@localess/vue' },
    ];

    hook(nuxt, 'components:extend')(components);

    expect(components.map(c => c.pascalName)).toEqual(['AppHeader', 'LocalessDocument']);
  });

  it('regenerates the registry when a .vue file in the folder changes, for absolute and relative paths', async () => {
    const nuxt = createNuxt();
    nuxt.options.srcDir = dir;
    await registryContents({}, nuxt);
    const watch = hook(nuxt, 'builder:watch');

    await watch('add', join(dir, 'blocks', 'Teaser.vue'));
    await watch('add', join('blocks', 'Teaser.vue'));
    await watch('change', '/elsewhere/Teaser.vue');
    await watch('change', join(dir, 'blocks', 'teaser.ts'));

    expect(kit.updateTemplates).toHaveBeenCalledTimes(2);
  });
});
