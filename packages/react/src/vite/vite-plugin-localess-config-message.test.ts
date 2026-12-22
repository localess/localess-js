import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LocalessOptions } from './localess.js';
import { vitePluginLocalessConfigMessage } from './vite-plugin-localess-config-message.js';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_publictoken' };

describe('vitePluginLocalessConfigMessage', () => {
  let root: string;

  beforeEach(async () => {
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('localess.config.printed')];
    vi.stubEnv('VITEST', '');
    root = await mkdtemp(join(tmpdir(), 'localess-react-'));
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(root, { recursive: true, force: true });
  });

  function run(options: Partial<LocalessOptions>, command: 'serve' | 'build', hooks: string[]): string[] {
    const info = vi.fn();
    const plugin = vitePluginLocalessConfigMessage({ ...baseOptions, ...options }) as any;
    plugin.configResolved({ root, command, logger: { info } });
    for (const hook of hooks) plugin[hook]();
    return info.mock.calls.map(([message]) => message);
  }

  it('prints once when the dev server starts, and once for a build of several bundles', () => {
    expect(run({}, 'serve', ['configureServer', 'buildStart'])).toHaveLength(1);
    expect(run({ enableSync: true }, 'build', ['buildStart', 'buildStart'])).toHaveLength(1);
  });

  it('prints nothing when Vitest loads the config', () => {
    vi.stubEnv('VITEST', 'true');

    expect(run({}, 'serve', ['configureServer', 'buildStart'])).toEqual([]);
  });

  it('counts the files of componentsDir that are registered, and the entries set by hand', async () => {
    await mkdir(join(root, 'src/blocks/sections'), { recursive: true });
    for (const file of ['hero.tsx', 'hero.test.tsx', 'hero.stories.tsx', 'Fallback.tsx', 'sections/faq.jsx', 'sections/utils.ts']) {
      await writeFile(join(root, 'src/blocks', file), '');
    }

    const [message] = run(
      { componentsDir: 'src/blocks', components: { card: 'hero.tsx' }, fallbackComponent: 'Fallback', enableSync: true },
      'build',
      ['buildStart']
    );

    expect(message).toMatch(/ Components +2 from src\/blocks, 1 set by hand\n/);
    expect(message).toMatch(/ Fallback +Fallback\n/);
    expect(message).toMatch(/ Visual Editor +enabled\n/);
    expect(message).not.toContain('publictoken');
  });

  it('warns about a componentsDir that does not exist', () => {
    const [message] = run({ componentsDir: 'src/missing', fallbackComponent: false }, 'build', ['buildStart']);

    expect(message).toContain('⚠ the folder src/missing does not exist');
    expect(message).toContain('disabled: unknown blocks render nothing');
  });
});
