import { schemaTypeName } from '@localess/model';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  componentPath,
  componentsGlob,
  generateComponentsModuleCode,
  type ManualComponentRegistration,
  VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID,
  vitePluginImportLocalessComponents,
} from './vite-plugin-import-localess-components.js';

type Loader = () => Promise<unknown>;
type Registry = { localessComponents: Record<string, Loader>; localessFallbackComponent: Loader | false | undefined };

/**
 * Runs the generated module with its imports stubbed: `schemaTypeName` is the real one, `import.meta.glob` returns
 * `modules`, and each manual or fallback import is the value given for it.
 */
function evaluate(code: string, modules: Record<string, unknown> = {}, imports: Record<string, unknown> = {}): Registry {
  const body = code
    .replace(/^\s*import .*;$/gm, '')
    .replace(/import\.meta\.glob\(.*\{ eager: true \}\)/, '__globbed__')
    .replace(/export \{ localessComponents, localessFallbackComponent \};?/, 'return { localessComponents, localessFallbackComponent };');
  const names = Object.keys(imports);
  return new Function('schemaTypeName', '__globbed__', ...names, body)(schemaTypeName, modules, ...names.map(name => imports[name]));
}

const manual = (key: string, importPath: string): ManualComponentRegistration => ({ key, importPath });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('componentsGlob', () => {
  it('finds .astro files in subfolders', () => {
    expect(componentsGlob('src/components/localess/')).toBe('/src/components/localess/**/*.astro');
  });
});

describe('componentPath', () => {
  it('resolves a path against componentsDir, adding .astro when it is missing', () => {
    expect(componentPath('src/components/localess', 'sections/Hero')).toBe('/src/components/localess/sections/Hero.astro');
    expect(componentPath('src/components/localess', 'sections/Hero.astro')).toBe('/src/components/localess/sections/Hero.astro');
  });

  it('resolves a path against the project root without componentsDir', () => {
    expect(componentPath(undefined, 'src/blocks/Hero')).toBe('/src/blocks/Hero.astro');
  });
});

describe('generateComponentsModuleCode', () => {
  it('reads no folder without componentsDir', () => {
    const code = generateComponentsModuleCode(undefined, []);

    expect(code).not.toContain('import.meta.glob');
    expect(Object.keys(evaluate(code).localessComponents)).toEqual([]);
  });

  it('globs componentsDir eagerly and imports schemaTypeName from the package', () => {
    const code = generateComponentsModuleCode('src/components/localess', []);

    expect(code).toContain(`import.meta.glob("/src/components/localess/**/*.astro", { eager: true })`);
    expect(code).toContain(`import { schemaTypeName } from '@localess/astro';`);
  });

  it('serves a file to the schema its name gives, however either is spelled, as a loader', async () => {
    const { localessComponents } = evaluate(generateComponentsModuleCode('src', []), {
      '/src/hero-banner.astro': { default: 'HeroBannerComponent' },
      '/src/Page.astro': { default: 'PageComponent' },
    });

    for (const id of ['hero-banner', 'hero_banner', 'heroBanner', 'HeroBanner']) {
      expect(await localessComponents[id]()).toBe('HeroBannerComponent');
      expect(Object.hasOwn(localessComponents, id)).toBe(true);
    }
    expect(await localessComponents['page']()).toBe('PageComponent');
    expect(Object.keys(localessComponents)).toEqual(['Page', 'HeroBanner']);
  });

  it('reports a schema with no component as absent', () => {
    const { localessComponents } = evaluate(generateComponentsModuleCode('src', []), { '/src/Page.astro': { default: 'P' } });

    expect(localessComponents['Footer']).toBeUndefined();
    expect('Footer' in localessComponents).toBe(false);
  });

  it('lets a components entry win over a file with its name, without a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const code = generateComponentsModuleCode('src', [manual('hero-banner', '/src/custom/Hero.astro')]);

    const { localessComponents } = evaluate(
      code,
      { '/src/HeroBanner.astro': { default: 'FileHero' } },
      { __manual_component_0__: 'ManualHero' }
    );

    expect(await localessComponents['HeroBanner']()).toBe('ManualHero');
    expect(warn).not.toHaveBeenCalled();
  });

  it('keeps the first of two files with one name, in path order, and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { localessComponents } = evaluate(generateComponentsModuleCode('src', []), {
      '/src/sections/Hero.astro': { default: 'SectionsHero' },
      '/src/blocks/hero.astro': { default: 'BlocksHero' },
    });

    expect(await localessComponents['Hero']()).toBe('BlocksHero');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('"Hero": /src/blocks/hero.astro is used, /src/sections/Hero.astro is ignored')
    );
  });

  it('warns when two components entries take one name', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const code = generateComponentsModuleCode(undefined, [manual('hero', '/a.astro'), manual('Hero', '/b.astro')]);

    const { localessComponents } = evaluate(code, {}, { __manual_component_0__: 'A', __manual_component_1__: 'B' });

    expect(await localessComponents['Hero']()).toBe('A');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"Hero": components.hero is used, components.Hero is ignored'));
  });

  it('reads a statically imported component through a getter, when the loader runs', () => {
    const code = generateComponentsModuleCode(undefined, [manual('hero', '/src/Hero.astro')]);

    expect(code).toContain('import __manual_component_0__ from "/src/Hero.astro";');
    expect(code).toContain('{ get default() { return __manual_component_0__; } }');
  });

  it('exports the fallback component apart from the registry, false as given, or undefined without one', async () => {
    const code = generateComponentsModuleCode('src', [], '/src/Fallback.astro', ['/src/Fallback.astro']);
    const { localessComponents, localessFallbackComponent } = evaluate(
      code,
      { '/src/Fallback.astro': { default: 'FallbackFile' }, '/src/Page.astro': { default: 'P' } },
      { __fallback_component__: 'Fallback' }
    );

    expect(code).toContain('import __fallback_component__ from "/src/Fallback.astro";');
    expect(await (localessFallbackComponent as Loader)()).toBe('Fallback');
    expect(Object.keys(localessComponents)).toEqual(['Page']);
    expect(evaluate(generateComponentsModuleCode(undefined, [], false)).localessFallbackComponent).toBe(false);
    expect(evaluate(generateComponentsModuleCode(undefined, [])).localessFallbackComponent).toBeUndefined();
  });

  it('escapes paths, so a quote in one does not break the module', () => {
    const code = generateComponentsModuleCode("src/it's", [manual("it's", "/src/it's/Hero.astro")]);

    expect(() => evaluate(code, {}, { __manual_component_0__: 'Hero' })).not.toThrow();
  });
});

describe('vitePluginImportLocalessComponents', () => {
  const load = (options: Parameters<typeof vitePluginImportLocalessComponents>[0], resolve: (id: string) => unknown) =>
    (vitePluginImportLocalessComponents(options).load as any).call(
      { resolve: async (id: string) => resolve(id) },
      `\0${VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID}`
    );

  it('resolves the virtual module id', async () => {
    const resolved = await (vitePluginImportLocalessComponents().resolveId as any)(VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID);

    expect(resolved).toBe(`\0${VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID}`);
  });

  it('ignores other module ids', async () => {
    expect(await (vitePluginImportLocalessComponents().resolveId as any)('some-other-module')).toBeUndefined();
    expect(await (vitePluginImportLocalessComponents().load as any)('some-other-module')).toBeUndefined();
  });

  it('resolves components entries against componentsDir', async () => {
    const loaded = await load({ componentsDir: 'src/components', components: { hero: 'sections/Hero' } }, id => ({ id }));

    expect(loaded.code).toContain('import __manual_component_0__ from "/src/components/sections/Hero.astro";');
  });

  it('resolves components entries against the project root without componentsDir', async () => {
    const loaded = await load({ components: { hero: 'src/blocks/Hero.astro' } }, id => ({ id }));

    expect(loaded.code).toContain('import __manual_component_0__ from "/src/blocks/Hero.astro";');
    expect(loaded.code).not.toContain('import.meta.glob');
  });

  it('resolves a fallbackComponent path like a components entry, and leaves the file out of the folder', async () => {
    const loaded = await load({ componentsDir: 'src', fallbackComponent: 'Fallback' }, id => ({ id }));

    expect(loaded.code).toContain('import __fallback_component__ from "/src/Fallback.astro";');
    expect(loaded.code).toContain('new Set(["/src/Fallback.astro"])');
  });

  it('passes a false fallback on, with nothing to resolve', async () => {
    const loaded = await load({ componentsDir: 'src', fallbackComponent: false }, () => null);

    expect(loaded.code).toContain('const localessFallbackComponent = false;');
    expect(loaded.code).not.toContain('__fallback_component__');
  });

  it('fails the build when a components entry does not resolve, with or without a fallback', async () => {
    const resolve = (id: string) => (id === '/src/Fallback.astro' ? { id } : null);
    for (const fallbackComponent of [undefined, 'Fallback']) {
      await expect(load({ componentsDir: 'src', components: { hero: 'Missing' }, fallbackComponent }, resolve)).rejects.toThrow(
        '[@localess/astro] components.hero: "/src/Missing.astro" does not exist.'
      );
    }
  });

  it('fails the build when the fallback component does not resolve', async () => {
    await expect(load({ fallbackComponent: 'Missing' }, () => null)).rejects.toThrow(
      '[@localess/astro] fallbackComponent: "/Missing.astro" does not exist.'
    );
  });
});
