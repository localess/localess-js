import { describe, expect, it } from 'vitest';

import { buildDevtoolsPayload, renderDevtoolsPage } from './devtools';

const base = {
  origin: 'https://cms.example.com',
  spaceId: 'space-1',
  componentsDir: '/app/components/localess',
  files: [] as string[],
  overrides: {} as Record<string, string>,
};

describe('buildDevtoolsPayload', () => {
  it('reports token presence without ever carrying the values', () => {
    const payload = buildDevtoolsPayload({ ...base, token: 'public-secret-value', serverToken: 'server-secret-value' });

    expect(payload.hasPublicToken).toBe(true);
    expect(payload.hasServerToken).toBe(true);
    expect(JSON.stringify(payload)).not.toContain('public-secret-value');
    expect(JSON.stringify(payload)).not.toContain('server-secret-value');
  });

  it('reports a missing token as absent', () => {
    const payload = buildDevtoolsPayload({ ...base, serverToken: 's' });

    expect(payload.hasPublicToken).toBe(false);
    expect(payload.hasServerToken).toBe(true);
  });

  it('derives the schema name from the file name', () => {
    const payload = buildDevtoolsPayload({ ...base, token: 't', files: ['/app/components/localess/hero-banner.vue'] });

    expect(payload.components).toEqual([
      { file: '/app/components/localess/hero-banner.vue', key: 'hero-banner', resolvesAs: 'HeroBanner', ignored: false },
    ]);
  });

  it('drops mode suffixes, and marks a server component not registered', () => {
    const payload = buildDevtoolsPayload({ ...base, token: 't', files: ['/c/Map.client.vue', '/c/Chart.server.vue'] });

    expect(payload.components.map(c => [c.key, c.ignored])).toEqual([
      ['Map', false],
      ['Chart', true],
    ]);
  });

  it('marks entries that came from the components override map', () => {
    const payload = buildDevtoolsPayload({ ...base, token: 't', overrides: { Hero: 'blocks/Hero.vue' } });

    expect(payload.components).toEqual([{ file: 'blocks/Hero.vue', key: 'Hero', resolvesAs: 'Hero', override: true, ignored: false }]);
  });

  it('carries no componentsDir when it is not set', () => {
    expect(buildDevtoolsPayload({ ...base, componentsDir: undefined }).componentsDir).toBeUndefined();
  });

  it('handles Windows paths', () => {
    const payload = buildDevtoolsPayload({ ...base, token: 't', files: ['C:\\app\\components\\localess\\Page.vue'] });

    expect(payload.components[0].key).toBe('Page');
  });
});

describe('collisions in the payload', () => {
  it('reports two files with one schema name, and marks the second not registered', () => {
    const payload = buildDevtoolsPayload({ ...base, token: 't', files: ['/c/HeroBanner.vue', '/c/hero-banner.vue'] });

    expect(payload.collisions).toEqual([{ key: 'HeroBanner', kept: '/c/HeroBanner.vue', ignored: '/c/hero-banner.vue' }]);
    expect(payload.components.map(c => c.ignored)).toEqual([false, true]);
  });

  it('does not report an override replacing a file', () => {
    const payload = buildDevtoolsPayload({ ...base, token: 't', files: ['/c/Page.vue'], overrides: { Page: 'blocks/Custom.vue' } });

    expect(payload.collisions).toEqual([]);
    expect(payload.components.find(c => c.override)?.ignored).toBe(false);
    expect(payload.components.find(c => !c.override)?.ignored).toBe(true);
  });
});

describe('renderDevtoolsPage', () => {
  const payload = buildDevtoolsPayload({
    ...base,
    token: 'public-secret-value',
    serverToken: 'server-secret-value',
    files: ['/app/components/localess/page.vue', '/app/components/localess/button.vue'],
  });

  it('never renders a token value', () => {
    const html = renderDevtoolsPage(payload);

    expect(html).not.toContain('public-secret-value');
    expect(html).not.toContain('server-secret-value');
    expect(html).toContain('configured');
  });

  it('shows the origin, space, and folder', () => {
    const html = renderDevtoolsPage(payload);

    expect(html).toContain('https://cms.example.com');
    expect(html).toContain('space-1');
    expect(html).toContain('<code>/app/components/localess</code>');
  });

  it('lists each component and the schema name it serves', () => {
    const html = renderDevtoolsPage(payload);

    expect(html).toContain('<code>page</code>');
    expect(html).toContain('<code>Page</code>');
    expect(html).toContain('<code>Button</code>');
  });

  it('says so when componentsDir is not set', () => {
    const html = renderDevtoolsPage(buildDevtoolsPayload({ ...base, componentsDir: undefined }));

    expect(html).toContain('not set');
    expect(html).toContain('set <code>componentsDir</code> or <code>components</code>');
  });

  it('says so when the directory yielded nothing', () => {
    const html = renderDevtoolsPage(buildDevtoolsPayload({ ...base, token: 't' }));

    expect(html).toContain('No components found');
  });

  it('warns about a collision, naming both keys', () => {
    const html = renderDevtoolsPage(buildDevtoolsPayload({ ...base, token: 't', files: ['/c/HeroBanner.vue', '/c/hero-banner.vue'] }));

    expect(html).toContain('Naming collision');
    expect(html).toContain('<code>/c/HeroBanner.vue</code> is used, <code>/c/hero-banner.vue</code> is ignored');
  });

  it('does not warn when there is no collision', () => {
    expect(renderDevtoolsPage(payload)).not.toContain('Naming collision');
  });

  it('escapes values rather than injecting them as markup', () => {
    const html = renderDevtoolsPage(buildDevtoolsPayload({ ...base, token: 't', spaceId: '<img src=x onerror=alert(1)>' }));

    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x');
  });

  it('links to the space in Studio', () => {
    expect(renderDevtoolsPage(payload)).toContain('https://cms.example.com/spaces/space-1');
  });
});
