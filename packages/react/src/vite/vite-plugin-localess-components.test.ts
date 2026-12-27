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
  it('finds .tsx and .jsx files in subfolders, without tests and stories', () => {
    expect(componentsGlob('src/components/localess/')).toEqual([
      '/src/components/localess/**/*.{tsx,jsx}',
      '!/src/components/localess/**/*.test.*',
      '!/src/components/localess/**/*.spec.*',
      '!/src/components/localess/**/*.stories.*',
    ]);
  });
});

describe('componentPath', () => {
  it('resolves a path against componentsDir', () => {
    expect(componentPath('src/components/localess', 'sections/Hero.tsx')).toEqual({
      importPath: '/src/components/localess/sections/Hero.tsx',
      exportName: undefined,
    });
  });

  it('resolves a path against the project root without componentsDir', () => {
    expect(componentPath(undefined, 'app/blocks/Hero.tsx')).toEqual({ importPath: '/app/blocks/Hero.tsx', exportName: undefined });
  });

  it('splits off a #ExportName suffix', () => {
    expect(componentPath('src', './hero.tsx#HeroBlock')).toEqual({ importPath: '/src/./hero.tsx', exportName: 'HeroBlock' });
  });
});

describe('generateComponentsModuleCode', () => {
  it('reads no folder without componentsDir', () => {
    const code = generateComponentsModuleCode(undefined, []);

    expect(code).not.toContain('import.meta.glob');
    expect(Object.keys(evaluate(code).localessComponents)).toEqual([]);
  });

  it('globs componentsDir eagerly with the excluding patterns', () => {
    const code = generateComponentsModuleCode('src/components/localess', []);

    expect(code).toContain(`import.meta.glob(${JSON.stringify(componentsGlob('src/components/localess'))}, { eager: true })`);
  });

  it('serves a file to the schema its name gives, however either is spelled', () => {
    const { localessComponents } = evaluate(generateComponentsModuleCode('src', []), {
      '/src/hero-banner.tsx': { default: 'HeroBannerComponent' },
      '/src/Page.tsx': { default: 'PageComponent' },
    });

    for (const id of ['hero-banner', 'hero_banner', 'heroBanner', 'HeroBanner']) {
      expect(localessComponents[id]).toBe('HeroBannerComponent');
      expect(Object.hasOwn(localessComponents, id)).toBe(true);
    }
    expect(localessComponents['page']).toBe('PageComponent');
    expect(Object.keys(localessComponents)).toEqual(['Page', 'HeroBanner']);
  });

  it('reports a schema with no component as absent', () => {
    const { localessComponents } = evaluate(generateComponentsModuleCode('src', []), { '/src/Page.tsx': { default: 'PageComponent' } });

    expect(localessComponents['Footer']).toBeUndefined();
    expect(Object.hasOwn(localessComponents, 'Footer')).toBe(false);
    expect('Footer' in localessComponents).toBe(false);
  });

  it('takes the export named after the schema when the file has no default export', () => {
    const { localessComponents } = evaluate(generateComponentsModuleCode('src', []), {
      '/src/hero-banner.tsx': { HeroBanner: 'NamedHeroBanner', heroBannerProps: {} },
    });

    expect(localessComponents['hero-banner']).toBe('NamedHeroBanner');
  });

  it('fails when a file exports neither a default nor the schema name', () => {
    expect(() => evaluate(generateComponentsModuleCode('src', []), { '/src/page.tsx': { PageLocaless: 'PageComponent' } })).toThrow(
      '[@localess/react/vite] /src/page.tsx exports no component: export it as the default export, or as "Page".'
    );
  });

  it('lets a components entry win over a file with its name, without a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const code = generateComponentsModuleCode('src', [manual('hero-banner', '/src/custom/Hero.tsx')]);

    const { localessComponents } = evaluate(
      code,
      { '/src/HeroBanner.tsx': { default: 'FileHero' } },
      { __manual_component_0__: 'ManualHero' }
    );

    expect(localessComponents['HeroBanner']).toBe('ManualHero');
    expect(warn).not.toHaveBeenCalled();
  });

  it('keeps the first of two files with one name, in path order, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { localessComponents } = evaluate(generateComponentsModuleCode('src', []), {
      '/src/sections/Hero.tsx': { default: 'SectionsHero' },
      '/src/blocks/hero.tsx': { default: 'BlocksHero' },
    });

    expect(localessComponents['Hero']).toBe('BlocksHero');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"Hero": /src/blocks/hero.tsx is used, /src/sections/Hero.tsx is ignored'));
  });

  it('warns when two components entries take one name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const code = generateComponentsModuleCode(undefined, [manual('hero', '/a.tsx'), manual('Hero', '/b.tsx')]);

    const { localessComponents } = evaluate(code, {}, { __manual_component_0__: 'A', __manual_component_1__: 'B' });

    expect(localessComponents['Hero']).toBe('A');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"Hero": components.hero is used, components.Hero is ignored'));
  });

  it('imports components entries by default or named export', () => {
    const code = generateComponentsModuleCode(undefined, [
      manual('hero', '/src/Hero.tsx'),
      manual('page', '/src/page.tsx', 'PageLocaless'),
    ]);

    expect(code).toContain(`import __manual_component_0__ from "/src/Hero.tsx";`);
    expect(code).toContain(`import { PageLocaless as __manual_component_1__ } from "/src/page.tsx";`);
  });

  it('exports the fallback component, false as given, or undefined without one', () => {
    const withFallback = generateComponentsModuleCode(undefined, [], { importPath: '/src/Fallback.tsx', exportName: 'Missing' });

    expect(withFallback).toContain(`import { Missing as __fallback_component__ } from "/src/Fallback.tsx";`);
    expect(evaluate(withFallback, {}, { __fallback_component__: 'FallbackComponent' }).localessFallbackComponent).toBe('FallbackComponent');
    expect(evaluate(generateComponentsModuleCode(undefined, [], false)).localessFallbackComponent).toBe(false);
    expect(evaluate(generateComponentsModuleCode(undefined, [])).localessFallbackComponent).toBeUndefined();
  });

  it('leaves the fallback component out of the registry when it is in the folder', () => {
    const code = generateComponentsModuleCode('src', [], { importPath: '/abs/src/Fallback.tsx' }, ['/src/Fallback.tsx']);

    const { localessComponents, localessFallbackComponent } = evaluate(
      code,
      { '/src/Fallback.tsx': { default: 'FallbackFile' }, '/src/Page.tsx': { default: 'PageComponent' } },
      { __fallback_component__: 'Fallback' }
    );

    expect(Object.keys(localessComponents)).toEqual(['Page']);
    expect(localessComponents['Fallback']).toBeUndefined();
    expect(localessFallbackComponent).toBe('Fallback');
  });

  it('escapes paths, so a quote in one does not break the module', () => {
    const code = generateComponentsModuleCode("src/it's", [manual("it's", "/src/it's/Hero.tsx")]);

    expect(() => evaluate(code, {}, { __manual_component_0__: 'Hero' })).not.toThrow();
  });
});

describe('globKeyOf', () => {
  it('is the path from the Vite root with a leading slash', () => {
    expect(globKeyOf('/app', '/app/src/components/Fallback.tsx')).toBe('/src/components/Fallback.tsx');
  });

  it('is undefined for a file outside the root, or in a folder that only starts with its name', () => {
    expect(globKeyOf('/app', '/elsewhere/Fallback.tsx')).toBeUndefined();
    expect(globKeyOf('/app', '/application/Fallback.tsx')).toBeUndefined();
  });

  it('accepts a root with a trailing slash, and a Windows drive', () => {
    expect(globKeyOf('/app/', '/app/src/Fallback.tsx')).toBe('/src/Fallback.tsx');
    expect(globKeyOf('C:/app', 'C:/app/src/Fallback.tsx')).toBe('/src/Fallback.tsx');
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
    const loaded = await load({ componentsDir: 'src/components', components: { hero: 'sections/Hero.tsx#HeroBlock' } }, id => ({ id }));

    expect(loaded.code).toContain(`import { HeroBlock as __manual_component_0__ } from "/src/components/sections/Hero.tsx";`);
  });

  it('resolves components entries against the project root without componentsDir', async () => {
    const loaded = await load({ components: { hero: 'app/blocks/Hero.tsx' } }, id => ({ id }));

    expect(loaded.code).toContain(`import __manual_component_0__ from "/app/blocks/Hero.tsx";`);
    expect(loaded.code).not.toContain('import.meta.glob');
  });

  it('resolves the fallback component like a components entry', async () => {
    const loaded = await load({ componentsDir: 'src', fallbackComponent: 'Fallback.tsx' }, id => ({ id }));

    expect(loaded.code).toContain(`import __fallback_component__ from "/src/Fallback.tsx";`);
  });

  it('leaves a fallback component inside componentsDir out of the folder, even when its path has no extension', async () => {
    const plugin = vitePluginLocalessComponents({ componentsDir: 'src/components', fallbackComponent: 'Fallback' });
    (plugin.configResolved as any)({ root: '/app' });

    const loaded = await (plugin.load as any).call(
      { resolve: async (id: string) => ({ id: `/app${id}.tsx` }) },
      `\0${VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID}`
    );

    expect(loaded.code).toContain('import __fallback_component__ from "/app/src/components/Fallback.tsx";');
    expect(loaded.code).toContain('new Set(["/src/components/Fallback.tsx"])');
  });

  it('fails the build when a components entry does not resolve', async () => {
    await expect(load({ componentsDir: 'src', components: { hero: 'Missing.tsx' } }, () => null)).rejects.toThrow(
      '[@localess/react/vite] components.hero: "/src/Missing.tsx" does not exist.'
    );
  });

  it('passes a false fallback on, with nothing to resolve', async () => {
    const loaded = await load({ componentsDir: 'src', fallbackComponent: false }, () => null);

    expect(loaded.code).toContain('const localessFallbackComponent = false;');
    expect(loaded.code).not.toContain('__fallback_component__');
  });

  it('fails the build when the fallback component does not resolve', async () => {
    await expect(load({ fallbackComponent: 'Missing.tsx' }, () => null)).rejects.toThrow(
      '[@localess/react/vite] fallbackComponent: "/Missing.tsx" does not exist.'
    );
  });
});
