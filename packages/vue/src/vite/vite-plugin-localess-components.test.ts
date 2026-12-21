import { schemaTypeName } from '@localess/model';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  componentPath,
  componentsGlob,
  generateComponentsModuleCode,
  type ManualComponentRegistration,
  VIRTUAL_LOCALESS_VUE_COMPONENTS_MODULE_ID,
  vitePluginLocalessComponents,
} from './vite-plugin-localess-components.js';

/**
 * Runs the generated module with its imports stubbed: `schemaTypeName` is the real one, `import.meta.glob` returns
 * `modules`, and each manual import is the value given for it.
 */
function evaluate(code: string, modules: Record<string, unknown> = {}, imports: Record<string, unknown> = {}): Record<string, unknown> {
  const body = code
    .replace(/^\s*import .*;$/gm, '')
    .replace(/import\.meta\.glob\(.*\{ eager: true \}\)/, '__globbed__')
    .replace(/export \{ localessComponents \};?/, 'return localessComponents;');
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
    expect(Object.keys(evaluate(code))).toEqual([]);
  });

  it('globs componentsDir eagerly with the excluding pattern', () => {
    const code = generateComponentsModuleCode('src/components/localess', []);

    expect(code).toContain(`import.meta.glob(${JSON.stringify(componentsGlob('src/components/localess'))}, { eager: true })`);
    expect(code).toContain(`import { schemaTypeName } from '@localess/vue';`);
  });

  it('serves a file to the schema its name gives, however either is spelled', () => {
    const registry = evaluate(generateComponentsModuleCode('src', []), {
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
    const registry = evaluate(generateComponentsModuleCode('src', []), { '/src/Page.vue': { default: 'PageComponent' } });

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

    const registry = evaluate(code, { '/src/HeroBanner.vue': { default: 'FileHero' } }, { __manual_component_0__: 'ManualHero' });

    expect(registry['HeroBanner']).toBe('ManualHero');
    expect(warn).not.toHaveBeenCalled();
  });

  it('keeps the first of two files with one name, in path order, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const registry = evaluate(generateComponentsModuleCode('src', []), {
      '/src/sections/Hero.vue': { default: 'SectionsHero' },
      '/src/blocks/hero.vue': { default: 'BlocksHero' },
    });

    expect(registry['Hero']).toBe('BlocksHero');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"Hero": /src/blocks/hero.vue is used, /src/sections/Hero.vue is ignored'));
  });

  it('warns when two components entries take one name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const code = generateComponentsModuleCode(undefined, [manual('hero', '/a.vue'), manual('Hero', '/b.vue')]);

    const registry = evaluate(code, {}, { __manual_component_0__: 'A', __manual_component_1__: 'B' });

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

  it('escapes paths, so a quote in one does not break the module', () => {
    const code = generateComponentsModuleCode("src/it's", [manual("it's", "/src/it's/Hero.vue")]);

    expect(() => evaluate(code, {}, { __manual_component_0__: 'Hero' })).not.toThrow();
  });
});

describe('vitePluginLocalessComponents', () => {
  const load = (options: Parameters<typeof vitePluginLocalessComponents>[0], resolve: (id: string) => unknown) =>
    (vitePluginLocalessComponents(options).load as any).call(
      { resolve: async (id: string) => resolve(id) },
      `\0${VIRTUAL_LOCALESS_VUE_COMPONENTS_MODULE_ID}`
    );

  it('resolves the virtual module id', async () => {
    const resolved = await (vitePluginLocalessComponents().resolveId as any)(VIRTUAL_LOCALESS_VUE_COMPONENTS_MODULE_ID);

    expect(resolved).toBe(`\0${VIRTUAL_LOCALESS_VUE_COMPONENTS_MODULE_ID}`);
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
});
