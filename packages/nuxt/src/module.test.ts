import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { schemaTypeName } from '@localess/vue';
import { describe, expect, it } from 'vitest';

import { generateComponentsTemplate, resolveComponentPath, resolveComponentsDir } from './module';

/**
 * Runs the generated template with each `import` rewritten to a string literal of its specifier, and
 * `createClientOnly` marking what it wraps, so assertions read the registry the template builds rather
 * than its source text.
 */
function evaluate(code: string): { localessComponents: Record<string, unknown>; localessFallbackComponent: unknown } {
  const body = code
    .replace(/^import \{ schemaTypeName \} from '@localess\/vue';$/m, '')
    .replace(/^import \{ createClientOnly \} from '#app\/components\/client-only';$/m, '')
    .replace(/import \{ (\w+) as (__\w+__) \} from ("[^"]+");/g, 'const $2 = $3 + "#$1";')
    .replace(/import (__\w+__) from ("[^"]+");/g, 'const $1 = $2;')
    .replace(/export \{ localessComponents, localessFallbackComponent \};?/, 'return { localessComponents, localessFallbackComponent };');
  return new Function('schemaTypeName', 'createClientOnly', body)(schemaTypeName, (c: string) => `client-only(${c})`);
}

describe('generateComponentsTemplate', () => {
  it('serves a file to the schema its name gives, however either is spelled', () => {
    const { localessComponents } = evaluate(generateComponentsTemplate(['/c/hero-banner.vue', '/c/Page.vue'], []));

    for (const id of ['hero-banner', 'hero_banner', 'heroBanner', 'HeroBanner']) {
      expect(localessComponents[id]).toBe('/c/hero-banner.vue');
      expect(Object.hasOwn(localessComponents, id)).toBe(true);
    }
    expect(localessComponents['page']).toBe('/c/Page.vue');
    expect(Object.keys(localessComponents)).toEqual(['HeroBanner', 'Page']);
  });

  it('reports a schema with no component as absent', () => {
    const { localessComponents } = evaluate(generateComponentsTemplate(['/c/Page.vue'], []));

    expect(localessComponents['Footer']).toBeUndefined();
    expect(Object.hasOwn(localessComponents, 'Footer')).toBe(false);
  });

  it('keeps the first of two files with one name', () => {
    const { localessComponents } = evaluate(generateComponentsTemplate(['/c/HeroBanner.vue', '/c/hero-banner.vue'], []));

    expect(localessComponents['hero-banner']).toBe('/c/HeroBanner.vue');
  });

  it('lets a components entry win over a file with its name', () => {
    const { localessComponents } = evaluate(
      generateComponentsTemplate(['/c/HeroBanner.vue'], [{ key: 'hero-banner', importPath: '/c/Custom.vue' }])
    );

    expect(localessComponents['HeroBanner']).toBe('/c/Custom.vue');
  });

  it('imports a named export when the entry names one', () => {
    const code = generateComponentsTemplate([], [{ key: 'Page', importPath: '/c/blocks.ts', exportName: 'PageBlock' }]);

    expect(code).toContain('import { PageBlock as __component_0__ } from "/c/blocks.ts";');
  });

  it("drops Nuxt's mode suffixes from a file's name, and renders a .client.vue file on the client only", () => {
    const code = generateComponentsTemplate(['/c/Map.client.vue', '/c/Hero.global.vue'], []);
    const { localessComponents } = evaluate(code);

    expect(code).toContain(`import { createClientOnly } from '#app/components/client-only';`);
    expect(localessComponents['Map']).toBe('client-only(/c/Map.client.vue)');
    expect(localessComponents['Hero']).toBe('/c/Hero.global.vue');
  });

  it('imports createClientOnly only when a component needs it', () => {
    expect(generateComponentsTemplate(['/c/Page.vue'], [])).not.toContain('createClientOnly');
  });

  it('leaves server components out of the registry', () => {
    const { localessComponents } = evaluate(generateComponentsTemplate(['/c/Chart.server.vue', '/c/Note.island.vue'], []));

    expect(Object.keys(localessComponents)).toEqual([]);
  });

  it('normalises Windows separators into module specifiers', () => {
    const code = generateComponentsTemplate(['C:\\app\\components\\Page.vue'], []);

    expect(code).not.toContain('\\\\');
    expect(code).toContain('C:/app/components/Page.vue');
  });

  it('exports the fallback component, a named export when the path has one, apart from the registry', () => {
    const code = generateComponentsTemplate([], [], { importPath: '/c/Fallback.vue', exportName: 'Missing' });
    const { localessComponents, localessFallbackComponent } = evaluate(code);

    expect(code).toContain('import { Missing as __fallback_component__ } from "/c/Fallback.vue";');
    expect(localessFallbackComponent).toBe('/c/Fallback.vue#Missing');
    expect(Object.keys(localessComponents)).toEqual([]);
  });

  it('exports the fallback component as false when given, and undefined when none is configured', () => {
    expect(evaluate(generateComponentsTemplate([], [], false)).localessFallbackComponent).toBe(false);
    expect(evaluate(generateComponentsTemplate([], [])).localessFallbackComponent).toBeUndefined();
  });

  it('escapes paths, so a quote in one does not break the module', () => {
    expect(() => evaluate(generateComponentsTemplate(["/c/it's/Hero.vue"], []))).not.toThrow();
  });
});

describe('resolveComponentsDir', () => {
  const alias = { '~': '/app/app', '@': '/app/app', '~~': '/app', '@@': '/app' };

  it('is undefined when componentsDir is not set', () => {
    expect(resolveComponentsDir(undefined, '/app', alias)).toBeUndefined();
  });

  it("expands Nuxt's aliases", () => {
    expect(resolveComponentsDir('~/components/localess', '/app', alias)).toBe('/app/app/components/localess');
    expect(resolveComponentsDir('@/components/localess', '/app', alias)).toBe('/app/app/components/localess');
    expect(resolveComponentsDir('~~/blocks', '/app', alias)).toBe('/app/blocks');
  });

  it('does not emit a double slash when the alias has a trailing separator', () => {
    expect(resolveComponentsDir('~/components/localess', '/app', { '~': '/app/app/' })).toBe('/app/app/components/localess');
  });

  it('resolves a relative path from the project root, and keeps an absolute one', () => {
    expect(resolveComponentsDir('app/components/localess', '/app', alias)).toBe('/app/app/components/localess');
    expect(resolveComponentsDir('/abs/components', '/app', alias)).toBe('/abs/components');
  });
});

describe('resolveComponentPath', () => {
  it('resolves a path against the base folder, with #ExportName split off', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'localess-nuxt-path-'));
    try {
      await writeFile(join(dir, 'blocks.ts'), '');

      expect(resolveComponentPath('components.page', 'blocks.ts#PageBlock', dir)).toEqual({
        importPath: join(dir, 'blocks.ts'),
        exportName: 'PageBlock',
      });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('fails, naming the option, when the file does not exist', () => {
    expect(() => resolveComponentPath('components.hero', 'Missing.vue', '/nowhere')).toThrow(
      '[@localess/nuxt] components.hero: "Missing.vue" does not exist'
    );
  });
});
