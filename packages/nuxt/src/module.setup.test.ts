import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { FSWatcher } from 'chokidar';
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

const watchers: FSWatcher[] = [];

vi.mock('chokidar', async importOriginal => {
  const chokidar = await importOriginal<typeof import('chokidar')>();
  return {
    ...chokidar,
    watch: (...args: Parameters<typeof chokidar.watch>) => {
      const watcher = chokidar.watch(...args);
      watchers.push(watcher);
      return watcher;
    },
  };
});

afterEach(async () => {
  await Promise.all(watchers.splice(0).map(watcher => watcher.close()));
});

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
      watchers: { chokidar: {} },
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

  it('keeps token out of runtimeConfig.public entirely', async () => {
    const nuxt = await setup({ ...baseOptions, token: 'prv_secrettoken' });

    expect(nuxt.options.runtimeConfig.localess.token).toBe('prv_secrettoken');
    expect(JSON.stringify(nuxt.options.runtimeConfig.public)).not.toContain('prv_secrettoken');
  });

  it('puts version in the private runtime config only', async () => {
    const nuxt = await setup({ ...baseOptions, token: 'prv_secrettoken', version: 'draft' });

    expect(nuxt.options.runtimeConfig.localess.version).toBe('draft');
    expect(nuxt.options.runtimeConfig.public.localess).not.toHaveProperty('version');
  });

  it('keeps the key of an unset token, so NUXT_LOCALESS_TOKEN can fill it at run time', async () => {
    const nuxt = await setup(baseOptions);

    expect(nuxt.options.runtimeConfig.localess).toHaveProperty('token');
  });

  describe("the app's own runtimeConfig.localess", () => {
    async function setupWith(runtimeConfig: Record<string, unknown>, options: Record<string, unknown> = {}) {
      const nuxt = createNuxt();
      nuxt.options.runtimeConfig = { public: {}, ...runtimeConfig };
      await moduleDefinition.setup({ ...moduleDefinition.defaults, ...baseOptions, ...options }, nuxt);
      return nuxt.options.runtimeConfig;
    }

    it('keeps its other keys, each on its own side', async () => {
      const config = await setupWith({ localess: { webhookSecret: 's' }, public: { localess: { theme: 'dark' }, other: 1 } });

      expect(config.localess).toMatchObject({ webhookSecret: 's' });
      expect(config.public).toMatchObject({ localess: { theme: 'dark', ...baseOptions }, other: 1 });
      expect(JSON.stringify(config.public)).not.toContain('webhookSecret');
    });

    it('is replaced by an option that is set, and used for one that is not', async () => {
      const own = { localess: { token: 'pub_own', cacheTTL: 60 }, public: { localess: { origin: 'https://own', enableSync: true } } };

      const config = await setupWith(own, { token: 'prv_option' });

      expect(config.localess).toMatchObject({ token: 'prv_option', cacheTTL: 60 });
      expect(config.public.localess).toEqual({ ...baseOptions, enableSync: true, debug: false });
      expect((await setupWith(own, { cacheTTL: false, enableSync: false })).localess).toMatchObject({ token: 'pub_own', cacheTTL: false });
      expect((await setupWith(own, { enableSync: false })).public.localess.enableSync).toBe(false);
    });

    it('has its token checked like the option', async () => {
      await expect(setupWith({ localess: { token: 'mgt_own' } })).rejects.toThrow(/Management token/);
    });
  });

  it('fails when origin or spaceId is missing', async () => {
    await expect(setup({ spaceId: 'space-1' })).rejects.toThrow(/origin/);
    await expect(setup({ origin: 'https://cms.example.com' })).rejects.toThrow(/spaceId/);
  });

  it('does not fail `nuxt prepare`, which runs after every install, on a configuration that is not there yet', async () => {
    const prepare = async (options: Record<string, unknown>) => {
      const nuxt = createNuxt();
      Object.assign(nuxt.options, { _prepare: true, dev: false });
      await moduleDefinition.setup({ ...moduleDefinition.defaults, ...options }, nuxt);
      return nuxt;
    };

    const nuxt = await prepare({});
    expect(nuxt.options.runtimeConfig.public.localess).toMatchObject({ origin: '', spaceId: '' });
    expect(kit.addTemplate).toHaveBeenCalled();
    await expect(prepare({ ...baseOptions, token: 'mgt_token' })).resolves.toBeDefined();
    await expect(setup({ ...baseOptions, token: 'mgt_token' })).rejects.toThrow(/Management token/);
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

  it('prints the type of the token, never its value, and the registered components', async () => {
    await writeFile(join(dir, 'Hero.vue'), '');
    await writeFile(join(dir, 'Chart.server.vue'), '');

    const message = await printed({
      token: 'prv_secrettoken',
      componentsDir: dir,
      components: { card: 'Hero.vue' },
      fallbackComponent: false,
      enableSync: true,
    });

    expect(message).toMatch(/^\[Localess\] @localess\/nuxt /);
    expect(message).toMatch(/ Token +Preview, can read drafts\n/);
    expect(message).toMatch(/ Version +published \(default\)\n/);
    expect(message).toMatch(/ Cache +5 minutes \(default\)\n/);
    expect(message).toContain(`1 from ${dir}, 1 set by hand`);
    expect(message).toContain('disabled: unknown blocks render nothing');
    expect(message).toMatch(/ Visual Editor +enabled\n/);
    expect(message).toMatch(/ Debug +disabled \(default\)\n/);
    expect(message).not.toMatch(/secrettoken/);
  });

  it('says a build cannot see a token set at run time', async () => {
    expect(await printed({}, { dev: false })).toMatch(/ Token +not set at build time: `NUXT_LOCALESS_TOKEN` sets it at run time\n/);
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
  it('fails the build for a Management token or an unprefixed value', async () => {
    await expect(setup({ ...baseOptions, token: 'mgt_managementtoken' })).rejects.toThrow(/`token`: .*Management token/);
    await expect(setup({ ...baseOptions, token: 'old-token' })).rejects.toThrow(/`token`: .*not a Localess API token/);
  });

  it('accepts a Public and a Preview token', async () => {
    for (const token of ['pub_publictoken', 'prv_previewtoken']) {
      await expect(setup({ ...baseOptions, token }), token).resolves.toBeDefined();
    }
  });

  it('fails the build for drafts with a Public `token`', async () => {
    const drafts = { ...baseOptions, version: 'draft' };
    await expect(setup({ ...drafts, token: 'pub_publictoken' })).rejects.toThrow(/`token`: `version: 'draft'` needs a Preview token/);
    await expect(setup({ ...drafts, token: 'prv_previewtoken' })).resolves.toBeDefined();
  });
});

describe('module setup — wiring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registers the runtime plugin', async () => {
    await setup({ ...baseOptions });

    expect(kit.addPlugin).toHaveBeenCalledWith('/resolved/runtime/plugin');
  });

  it('aliases #localess/server in both the app and nitro graphs', async () => {
    const nuxt = await setup({ ...baseOptions });

    expect(nuxt.options.alias['#localess/server']).toBe('/resolved/runtime/server/index');
    expect(nuxt.hook).toHaveBeenCalledWith('nitro:config', expect.any(Function));
  });

  it('has Nitro bundle the Localess packages, next to what the app has it bundle', async () => {
    const nuxt = await setup({ ...baseOptions });
    const configure = nuxt.hook.mock.calls.find((call: unknown[]) => call[0] === 'nitro:config')![1] as (config: any) => void;
    const [empty, own]: any[] = [{}, { externals: { inline: ['uuid'], external: ['sharp'] } }];

    configure(empty);
    configure(own);

    expect(empty.externals.inline).toEqual(['@localess/']);
    expect(own.externals).toEqual({ inline: ['uuid', '@localess/'], external: ['sharp'] });
  });

  it('auto-imports the composables and helpers, and auto-registers LocalessDocument', async () => {
    await setup({ ...baseOptions });

    for (const name of [
      'findLink',
      'findReference',
      'findAsset',
      'resolveAsset',
      'resolveAssetOriginal',
      'resolveAssetDownload',
      'useLocalessSync',
    ]) {
      expect(kit.addImports).toHaveBeenCalledWith(expect.objectContaining({ name, from: '@localess/vue' }));
    }
    expect(kit.addComponent).toHaveBeenCalledWith(expect.objectContaining({ name: 'LocalessDocument', filePath: '@localess/vue' }));
  });

  it('keeps the component options out of runtimeConfig entirely: they are applied when the registry is generated', async () => {
    const nuxt = await setup({ ...baseOptions, componentsDir: '~/components/localess' });

    expect(JSON.stringify(nuxt.options.runtimeConfig)).not.toContain('components');
  });

  it('transpiles @localess/vue', async () => {
    const nuxt = await setup({ ...baseOptions });

    expect(nuxt.options.build.transpile).toContain('@localess/vue');
  });
});

describe('module setup — devtools', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registers the dev route and a DevTools tab in dev', async () => {
    const nuxt = await setup({ ...baseOptions });

    expect(kit.addDevServerHandler).toHaveBeenCalledWith(expect.objectContaining({ route: '/__localess' }));
    expect(nuxt.hook).toHaveBeenCalledWith('devtools:customTabs', expect.any(Function));
  });

  it('registers nothing outside dev', async () => {
    const nuxt = createNuxt();
    nuxt.options.dev = false;
    await moduleDefinition.setup({ ...moduleDefinition.defaults, ...baseOptions }, nuxt);

    expect(kit.addDevServerHandler).not.toHaveBeenCalled();
    expect(nuxt.hook).not.toHaveBeenCalledWith('devtools:customTabs', expect.any(Function));
  });

  it('can be turned off with devtools: false', async () => {
    await setup({ ...baseOptions, devtools: false });

    expect(kit.addDevServerHandler).not.toHaveBeenCalled();
  });

  it('pushes a tab pointing at the dev route', async () => {
    const nuxt = await setup({ ...baseOptions });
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
    await moduleDefinition.setup({ ...moduleDefinition.defaults, ...baseOptions, token: 'prv_s', componentsDir: dir, ...options }, nuxt);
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
    await expect(setup({ ...baseOptions, token: 'prv_s', componentsDir: dir, fallbackComponent: 'Missing.vue' })).rejects.toThrow(
      /fallbackComponent.*Missing\.vue/
    );
  });

  it('fails the build when a components entry does not exist', async () => {
    await expect(setup({ ...baseOptions, token: 'prv_s', componentsDir: dir, components: { Hero: 'Missing.vue' } })).rejects.toThrow(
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

  describe('watching the folder in `nuxt dev`', () => {
    async function watched(nuxtOptions: Record<string, unknown> = {}, componentsDir = dir) {
      const nuxt = createNuxt();
      Object.assign(nuxt.options, nuxtOptions);
      await moduleDefinition.setup({ ...moduleDefinition.defaults, ...baseOptions, componentsDir }, nuxt);
      await Promise.all(watchers.map(watcher => new Promise<void>(resolve => watcher.on('ready', () => resolve()))));
      return nuxt;
    }

    it('regenerates the registry when a .vue file is added or removed, wherever the folder is', async () => {
      await watched();

      await writeFile(join(dir, 'blocks', 'Teaser.vue'), '');
      await vi.waitFor(() => expect(kit.updateTemplates).toHaveBeenCalledTimes(1), 3000);
      await rm(join(dir, 'blocks', 'Teaser.vue'));
      await vi.waitFor(() => expect(kit.updateTemplates).toHaveBeenCalledTimes(2), 3000);
    });

    it('sees a folder that is created later', async () => {
      await watched({}, join(dir, 'later'));

      await mkdir(join(dir, 'later'));
      await writeFile(join(dir, 'later', 'Teaser.vue'), '');

      await vi.waitFor(() => expect(kit.updateTemplates).toHaveBeenCalled(), 3000);
    });

    it('leaves the registry alone for an edit, another file type and an ignored file', async () => {
      await watched();

      await writeFile(join(dir, 'blocks', 'Hero.vue'), '<template><p /></template>');
      await writeFile(join(dir, 'blocks', 'teaser.ts'), '');
      await writeFile(join(dir, 'blocks', '-Draft.vue'), '');
      await new Promise(resolve => setTimeout(resolve, 500));

      expect(kit.updateTemplates).not.toHaveBeenCalled();
    });

    it('watches nothing in a build or `nuxt prepare`', async () => {
      await watched({ dev: false });
      await watched({ _prepare: true });

      expect(watchers).toHaveLength(0);
    });

    it('stops watching when Nuxt closes', async () => {
      const nuxt = await watched();

      await hook(nuxt, 'close')();

      expect(watchers[0].closed).toBe(true);
    });
  });
});
