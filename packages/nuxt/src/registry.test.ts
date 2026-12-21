import { describe, expect, it } from 'vitest';

import {
  componentFileNameOf,
  componentModeOf,
  formatCollisionWarning,
  formatServerFileWarning,
  resolveComponentRegistry,
} from './registry';

describe('componentFileNameOf', () => {
  it("is the file name without .vue and Nuxt's mode suffixes, on either separator", () => {
    expect(componentFileNameOf('/app/components/localess/sections/Hero.vue')).toBe('Hero');
    expect(componentFileNameOf('C:\\app\\components\\Page.vue')).toBe('Page');
    expect(componentFileNameOf('/c/Map.client.vue')).toBe('Map');
    expect(componentFileNameOf('/c/Hero.global.vue')).toBe('Hero');
    expect(componentFileNameOf('/c/Chart.server.global.vue')).toBe('Chart');
  });
});

describe('componentModeOf', () => {
  it('reads the mode as Nuxt does', () => {
    expect(componentModeOf('/c/Hero.vue')).toBe('all');
    expect(componentModeOf('/c/Hero.global.vue')).toBe('all');
    expect(componentModeOf('/c/Map.client.vue')).toBe('client');
    expect(componentModeOf('/c/Map.client.global.vue')).toBe('client');
    expect(componentModeOf('/c/Chart.server.vue')).toBe('server');
    expect(componentModeOf('/c/Note.island.vue')).toBe('server');
  });
});

describe('resolveComponentRegistry', () => {
  const entry = (key: string, importPath = `/custom/${key}.vue`) => ({ key, importPath });

  it('names each file by schema type name', () => {
    const resolved = resolveComponentRegistry(['/c/hero-banner.vue', '/c/Map.client.vue'], []);

    expect(resolved.components.map(c => [c.name, c.clientOnly])).toEqual([
      ['HeroBanner', false],
      ['Map', true],
    ]);
  });

  it('keeps the first of two files with one name, and reports the second', () => {
    const resolved = resolveComponentRegistry(['/c/blocks/Hero.vue', '/c/sections/hero.vue'], []);

    expect(resolved.components.map(c => c.source)).toEqual(['/c/blocks/Hero.vue']);
    expect(resolved.collisions).toEqual([{ key: 'Hero', kept: '/c/blocks/Hero.vue', ignored: '/c/sections/hero.vue' }]);
  });

  it('lets a components entry replace the files with its name, without reporting them', () => {
    const resolved = resolveComponentRegistry(['/c/HeroBanner.vue', '/c/Page.vue'], [entry('hero-banner')]);

    expect(resolved.components.map(c => c.source)).toEqual(['components.hero-banner', '/c/Page.vue']);
    expect(resolved.collisions).toEqual([]);
  });

  it('reports two components entries with one name', () => {
    const resolved = resolveComponentRegistry([], [entry('HeroBanner'), entry('hero-banner')]);

    expect(resolved.components.map(c => c.source)).toEqual(['components.HeroBanner']);
    expect(resolved.collisions).toEqual([{ key: 'HeroBanner', kept: 'components.HeroBanner', ignored: 'components.hero-banner' }]);
  });

  it('leaves server components out, and lists them', () => {
    const resolved = resolveComponentRegistry(['/c/Chart.server.vue', '/c/Page.vue'], []);

    expect(resolved.components.map(c => c.name)).toEqual(['Page']);
    expect(resolved.serverFiles).toEqual(['/c/Chart.server.vue']);
  });
});

describe('formatCollisionWarning', () => {
  it('names the schema name, what is used and what is ignored', () => {
    const message = formatCollisionWarning([{ key: 'Hero', kept: '/c/blocks/Hero.vue', ignored: '/c/sections/Hero.vue' }], source =>
      source.replace('/c/', '')
    );

    expect(message).toContain('[@localess/nuxt]');
    expect(message).toContain('"Hero": blocks/Hero.vue is used, sections/Hero.vue is ignored');
  });
});

describe('formatServerFileWarning', () => {
  it('names each server component', () => {
    expect(formatServerFileWarning(['/c/Chart.server.vue'], source => source.replace('/c/', ''))).toContain('  Chart.server.vue');
  });
});
