import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LocalessOptions } from '../models/index.js';
import { localessIntegration } from './localess-integration.js';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'prv_secrettoken' };

describe('configuration message', () => {
  let dir: string;

  beforeEach(async () => {
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('localess.config.printed')];
    vi.stubEnv('VITEST', '');
    dir = await mkdtemp(join(tmpdir(), 'localess-astro-'));
    await mkdir(join(dir, 'src/blocks/cards'), { recursive: true });
    for (const file of ['Hero.astro', 'Fallback.astro', 'Chart.tsx', 'cards/Teaser.astro'])
      await writeFile(join(dir, 'src/blocks', file), '');
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  });

  function printed(options: Partial<LocalessOptions> = {}, command = 'dev'): string[] {
    const info = vi.fn();
    (localessIntegration({ ...baseOptions, ...options }).hooks['astro:config:setup'] as any)({
      updateConfig: vi.fn(),
      injectScript: vi.fn(),
      addDevToolbarApp: vi.fn(),
      addMiddleware: vi.fn(),
      config: { output: 'server', root: pathToFileURL(`${dir}/`) },
      command,
      logger: { info },
    });
    return info.mock.calls.map(([message]) => message);
  }

  it("prints the settings, the token's type and the registered components", () => {
    const [message, ...rest] = printed({ componentsDir: 'src/blocks', components: { card: 'Hero' }, fallbackComponent: 'Fallback' });

    expect(rest).toEqual([]);
    expect(message).toMatch(/^\[Localess\] @localess\/astro /);
    expect(message).toMatch(/ Token +Preview, can read drafts\n/);
    expect(message).not.toContain('secrettoken');
    expect(message).toMatch(/ Components +2 from src\/blocks, 1 set by hand\n/);
    expect(message).toMatch(/ Fallback +Fallback\n/);
    expect(message).toMatch(/ Visual Editor +disabled \(default\)\n/);
  });

  it.each([
    [{ enableSync: true }, 'enabled, the page reloads after a save'],
    [{ livePreview: true }, 'enabled, edits show as they are typed'],
  ])('tells the two Visual Editor options apart: %o', (options, expected) => {
    expect(printed(options)[0]).toContain(expected);
  });

  it('warns about a componentsDir that does not exist', () => {
    expect(printed({ componentsDir: '/src/missing' })[0]).toContain('⚠ the folder /src/missing does not exist');
  });

  it('prints for a build, and for neither `astro sync`, `astro preview` nor Vitest', () => {
    expect(printed({}, 'build')).toHaveLength(1);
    expect(printed({ debug: true }, 'sync')).toEqual([]);
    expect(printed({ debug: true }, 'preview')).toEqual([]);
    vi.stubEnv('VITEST', 'true');
    expect(printed({ debug: true })).toEqual([]);
  });

  it('no source file imports a Node.js module: the browser build of every site would warn', async () => {
    const src = join(import.meta.dirname, '..');
    const files = (await readdir(src, { recursive: true })).filter(file => /\.(ts|astro)$/.test(file) && !file.endsWith('.test.ts'));

    expect(files).toContain(join('lib', 'print-config.ts'));
    for (const file of files) expect(await readFile(join(src, file), 'utf8'), file).not.toMatch(/(from|import\() ?'node:/);
  });
});
