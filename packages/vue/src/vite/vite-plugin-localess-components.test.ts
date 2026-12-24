import { schemaTypeName } from '@localess/model';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  componentPath,
  componentsGlob,
  generateComponentsModuleCode,
  globKeyOf,
  type ManualComponentRegistration,
  VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID,
  vitePluginLocalessComponents,
} from './vite-plugin-localess-components.js';

type Registry = { localessComponents: Record<string, unknown>; localessFallbackComponent: unknown };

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

const manual = (key: string, importPath: string, exportName?: string): ManualComponentRegistration => ({ key, importPath, exportName });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('componentsGlob', () => {
  it('finds .vue files in subfolders, without Histoire stories', () => {
    expect(componentsGlob('src/components/localess/')).toEqual([
      '/src/components/localess/**/*.vue',
      '!/src/components/localess/**/*.story.vue',
    ]);
  });
});

describe('componentPath', () => {
  it('resolves a path against componentsDir', () => {
    expect(componentPath('src/components/localess', 'sections/Hero.vue')).toEqual({
      importPath: '/src/components/localess/sections/Hero.vue',
      exportName: undefined,
    });
  });

  it('resolves a path against the project root without componentsDir', () => {
    expect(componentPath(undefined, 'app/blocks/Hero.vue')).toEqual({ importPath: '/app/blocks/Hero.vue', exportName: undefined });
  });

  it('splits off a #ExportName suffix', () => {
    expect(componentPath('src', 'blocks.ts#HeroBlock')).toEqual({ importPath: '/src/blocks.ts', exportName: 'HeroBlock' });
  });
});

describe('generateComponentsModuleCode', () => {
  it('reads no folder without componentsDir', () => {
    const code = generateComponentsModuleCode(undefined, []);

    expect(code).not.toContain('import.meta.glob');
    expect(Object.keys(evaluate(code).localessComponents)).toEqual([]);
  });

  it('globs componentsDir eagerly with the excluding pattern', () => {
    const code = generateComponentsModuleCode('src/components/localess', []);

    expect(code).toContain(`import.meta.glob(${JSON.stringify(componentsGlob('src/components/localess'))}, { eager: true })`);
    expect(code).toContain(`import { schemaTypeName } from '@localess/vue';`);
  });

  it('serves a file to the schema its name gives, however either is spelled', () => {
    const { localessComponents: registry } = evaluate(generateComponentsModuleCode('src', []), {
      '/src/hero-banner.vue': { default: 'HeroBannerComponent' },
      '/src/Page.vue': { default: 'PageComponent' },
    });

    for (const id of ['hero-banner', 'hero_banner', 'heroBanner', 'HeroBanner']) {
      expect(registry[id]).toBe('HeroBannerComponent');
      expect(Object.hasOwn(registry, id)).toBe(true);
    }
    expect(registry['page']).toBe('PageComponent');
    expect(Object.keys(registry)).toEqual(['Page', 'HeroBanner']);
  });

  it('reports a schema with no component as absent', () => {
    const { localessComponents: registry } = evaluate(generateComponentsModuleCode('src', []), {
      '/src/Page.vue': { default: 'PageComponent' },
    });

    expect(registry['Footer']).toBeUndefined();
    expect(Object.hasOwn(registry, 'Footer')).toBe(false);
    expect('Footer' in registry).toBe(false);
  });

  it('fails when a file has no default export', () => {
    expect(() => evaluate(generateComponentsModuleCode('src', []), { '/src/page.vue': { Page: 'PageComponent' } })).toThrow(
      "[@localess/vue/vite] /src/page.vue has no default export: a .vue file's component is its default export."
    );
  });

  it('lets a components entry win over a file with its name, without a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const code = generateComponentsModuleCode('src', [manual('hero-banner', '/src/custom/Hero.vue')]);

    const { localessComponents: registry } = evaluate(
      code,
      { '/src/HeroBanner.vue': { default: 'FileHero' } },
      { __manual_component_0__: 'ManualHero' }
    );

    expect(registry['HeroBanner']).toBe('ManualHero');
    expect(warn).not.toHaveBeenCalled();
  });

  it('keeps the first of two files with one name, in path order, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { localessComponents: registry } = evaluate(generateComponentsModuleCode('src', []), {
      '/src/sections/Hero.vue': { default: 'SectionsHero' },
      '/src/blocks/hero.vue': { default: 'BlocksHero' },
    });

    expect(registry['Hero']).toBe('BlocksHero');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"Hero": /src/blocks/hero.vue is used, /src/sections/Hero.vue is ignored'));
  });

  it('warns when two components entries take one name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const code = generateComponentsModuleCode(undefined, [manual('hero', '/a.vue'), manual('Hero', '/b.vue')]);

    const { localessComponents: registry } = evaluate(code, {}, { __manual_component_0__: 'A', __manual_component_1__: 'B' });

    expect(registry['Hero']).toBe('A');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"Hero": components.hero is used, components.Hero is ignored'));
  });

  it('does not warn when every name is distinct', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    evaluate(generateComponentsModuleCode('src', []), { '/src/Page.vue': { default: 'P' }, '/src/Hero.vue': { default: 'H' } });

    expect(warn).not.toHaveBeenCalled();
  });

  it('imports components entries by default or named export', () => {
    const code = generateComponentsModuleCode(undefined, [manual('hero', '/src/Hero.vue'), manual('page', '/src/blocks.ts', 'PageBlock')]);

    expect(code).toContain(`import __manual_component_0__ from "/src/Hero.vue";`);
    expect(code).toContain(`import { PageBlock as __manual_component_1__ } from "/src/blocks.ts";`);
  });

  it('exports the fallback component, false as given, or undefined without one', () => {
    const withFallback = generateComponentsModuleCode(undefined, [], { importPath: '/src/Fallback.vue', exportName: 'Missing' });

    expect(withFallback).toContain(`import { Missing as __fallback_component__ } from "/src/Fallback.vue";`);
    expect(evaluate(withFallback, {}, { __fallback_component__: 'FallbackComponent' }).localessFallbackComponent).toBe('FallbackComponent');
    expect(evaluate(generateComponentsModuleCode(undefined, [], false)).localessFallbackComponent).toBe(false);
    expect(evaluate(generateComponentsModuleCode(undefined, [])).localessFallbackComponent).toBeUndefined();
  });

  it('leaves the fallback component out of the registry when it is in the folder', () => {
    const code = generateComponentsModuleCode('src', [], { importPath: '/abs/src/Fallback.vue' }, ['/src/Fallback.vue']);

    const { localessComponents, localessFallbackComponent } = evaluate(
      code,
      { '/src/Fallback.vue': { default: 'FallbackFile' }, '/src/Page.vue': { default: 'PageComponent' } },
      { __fallback_component__: 'Fallback' }
    );

    expect(Object.keys(localessComponents)).toEqual(['Page']);
    expect(localessComponents['Fallback']).toBeUndefined();
    expect(localessFallbackComponent).toBe('Fallback');
  });

  it('escapes paths, so a quote in one does not break the module', () => {
    const code = generateComponentsModuleCode("src/it's", [manual("it's", "/src/it's/Hero.vue")]);

    expect(() => evaluate(code, {}, { __manual_component_0__: 'Hero' })).not.toThrow();
  });
});

describe('globKeyOf', () => {
  it('is the path from the Vite root with a leading slash', () => {
    expect(globKeyOf('/app', '/app/src/components/Fallback.vue')).toBe('/src/components/Fallback.vue');
  });

  it('is undefined for a file outside the root, or in a folder that only starts with its name', () => {
    expect(globKeyOf('/app', '/elsewhere/Fallback.vue')).toBeUndefined();
    expect(globKeyOf('/app', '/application/Fallback.vue')).toBeUndefined();
  });

  it('accepts a root with a trailing slash, and a Windows drive', () => {
    expect(globKeyOf('/app/', '/app/src/Fallback.vue')).toBe('/src/Fallback.vue');
    expect(globKeyOf('C:/app', 'C:/app/src/Fallback.vue')).toBe('/src/Fallback.vue');
  });
});

describe('vitePluginLocalessComponents', () => {
  const load = (options: Parameters<typeof vitePluginLocalessComponents>[0], resolve: (id: string) => unknown) =>
    (vitePluginLocalessComponents(options).load as any).call(
      { resolve: async (id: string) => resolve(id) },
      `\0${VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID}`
    );

  it('resolves the virtual module id', async () => {
    const resolved = await (vitePluginLocalessComponents().resolveId as any)(VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID);

    expect(resolved).toBe(`\0${VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID}`);
  });

  it('resolves components entries against componentsDir', async () => {
    const loaded = await load({ componentsDir: 'src/components', components: { hero: 'sections/Hero.vue' } }, id => ({ id }));

    expect(loaded.code).toContain(`import __manual_component_0__ from "/src/components/sections/Hero.vue";`);
  });

  it('resolves components entries against the project root without componentsDir', async () => {
    const loaded = await load({ components: { hero: 'app/blocks/Hero.vue' } }, id => ({ id }));

    expect(loaded.code).toContain(`import __manual_component_0__ from "/app/blocks/Hero.vue";`);
    expect(loaded.code).not.toContain('import.meta.glob');
  });

  it('fails the build when a components entry does not resolve', async () => {
    await expect(load({ componentsDir: 'src', components: { hero: 'Missing.vue' } }, () => null)).rejects.toThrow(
      '[@localess/vue/vite] components.hero: "/src/Missing.vue" does not exist.'
    );
  });

  it('resolves the fallback component like a components entry', async () => {
    const loaded = await load({ componentsDir: 'src', fallbackComponent: 'Fallback.vue' }, id => ({ id }));

    expect(loaded.code).toContain(`import __fallback_component__ from "/src/Fallback.vue";`);
  });

  it('leaves a fallback component inside componentsDir out of the folder, even when its path has no extension', async () => {
    const plugin = vitePluginLocalessComponents({ componentsDir: 'src/components', fallbackComponent: 'Fallback' });
    (plugin.configResolved as any)({ root: '/app' });

    const loaded = await (plugin.load as any).call(
      { resolve: async (id: string) => ({ id: `/app${id}.vue` }) },
      `\0${VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID}`
    );

    expect(loaded.code).toContain('import __fallback_component__ from "/app/src/components/Fallback.vue";');
    expect(loaded.code).toContain('new Set(["/src/components/Fallback.vue"])');
  });

  it('passes a false fallback on, with nothing to resolve', async () => {
    const loaded = await load({ componentsDir: 'src', fallbackComponent: false }, () => null);

    expect(loaded.code).toContain('const localessFallbackComponent = false;');
    expect(loaded.code).not.toContain('__fallback_component__');
  });

  it('fails the build when the fallback component does not resolve', async () => {
    await expect(load({ fallbackComponent: 'Missing.vue' }, () => null)).rejects.toThrow(
      '[@localess/vue/vite] fallbackComponent: "/Missing.vue" does not exist.'
    );
  });
});
