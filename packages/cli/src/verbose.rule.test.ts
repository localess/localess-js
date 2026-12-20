import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COMMAND_REQUIREMENTS } from './platform-version';

/**
 * The `--verbose` rule, checked on every command: each request and each changed file has a line on stderr, no secret and
 * no translation text is in it, and stdout is the same as without the option.
 */
const ORIGIN = 'https://cms.example.com';
const TOKEN = 'mgt_top-secret';
const SECRET_TEXT = 'Translation text';

const COMMANDS: Record<string, string[]> = {
  'agents-md': ['agents-md'],
  login: ['login', '-o', ORIGIN, '-s', 'demo', '-t', TOKEN],
  logout: ['logout'],
  'schema validate': ['schema', 'validate', 'entry.mjs'],
  'schema pull': ['schema', 'pull', '-p', 'pulled'],
  'schema diff': ['schema', 'diff', 'entry.mjs'],
  'schema push': ['schema', 'push', 'entry.mjs'],
  'translation pull': ['translation', 'pull', 'en', '-p', 'out/en.json'],
  'translation diff': ['translation', 'diff', 'en', '-p', 'en.json'],
  'translation push': ['translation', 'push', 'en', '-p', 'en.json', '-t', 'delete-missing-key', '--yes'],
  'type generate': ['type', 'generate'],
};

function answer(url: string, method: string): unknown {
  if (url.startsWith('https://registry.npmjs.org/')) return { version: '0.0.1' };
  if (url.endsWith('/assets/version.json')) return { version: '5.0.0' };
  if (url.endsWith('/schemas')) {
    if (method === 'GET') return [{ id: 'Hero', type: 'node', fields: [] }];
    return { message: 'Created 1, updated 0 schemas (0 unchanged)', counts: {}, ids: { created: ['Card'], updated: [] } };
  }
  if (url.endsWith('/translations/keys')) return ['nav.home', 'nav.old'];
  if (url.endsWith('/translations/en')) return { 'nav.home': SECRET_TEXT };
  if (url.endsWith('/translations/delete')) return { message: '1 key deleted', keys: ['nav.old'], skipped: [] };
  return { id: 'demo', name: 'Demo', defaultLocale: { id: 'en', name: 'English' } };
}

/** Every file below `dir` with its content. */
function snapshot(dir: string, prefix = ''): Map<string, string> {
  const files = new Map<string, string>();
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) for (const [path, content] of snapshot(full, join(prefix, entry))) files.set(path, content);
    else files.set(join(prefix, entry), readFileSync(full, 'utf8'));
  }
  return files;
}

describe('--verbose rule', () => {
  const cwd = process.cwd();
  let dir: string;
  let stdout: string[];
  let stderr: string[];

  beforeEach(() => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), 'localess-verbose-')));
    process.chdir(dir);
    for (const name of [
      'LOCALESS_ORIGIN',
      'LOCALESS_SPACE',
      'LOCALESS_TOKEN',
      'LOCALESS_SKIP_VERSION_CHECK',
      'LOCALESS_SKIP_UPDATE_CHECK',
      'NO_UPDATE_NOTIFIER',
      'CI',
    ])
      vi.stubEnv(name, undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => new Response(JSON.stringify(answer(url, init?.method ?? 'GET'))))
    );
    vi.spyOn(console, 'log').mockImplementation((...args) => void stdout.push(args.join(' ')));
    vi.spyOn(console, 'debug').mockImplementation((...args) => void stdout.push(args.join(' ')));
    vi.spyOn(console, 'error').mockImplementation((...args) => void stderr.push(args.join(' ')));
    vi.spyOn(console, 'warn').mockImplementation((...args) => void stderr.push(args.join(' ')));
    vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });
  });
  afterEach(() => {
    process.chdir(cwd);
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Runs one command in a fresh copy of the test folder, with the modules loaded anew (the CLI is one process per command). */
  async function run(args: string[]) {
    for (const entry of readdirSync(dir)) rmSync(join(dir, entry), { recursive: true });
    writeFileSync('entry.mjs', `export default { schemas: [{ id: 'Card', type: 'node', fields: [] }] };`);
    writeFileSync('en.json', JSON.stringify({ 'nav.home': SECRET_TEXT }));
    if (args[0] === 'agents-md') {
      writeFileSync('package.json', JSON.stringify({ dependencies: { '@localess/react': '5.0.0' } }));
      mkdirSync('node_modules/@localess/react', { recursive: true });
      writeFileSync('node_modules/@localess/react/package.json', JSON.stringify({ name: '@localess/react', version: '5.0.0' }));
      writeFileSync('node_modules/@localess/react/AGENTS.md', '# Guide\n\n## Rules\n\n- Read `docs/setup.md`.\n');
    }
    if (args[0] !== 'login') {
      mkdirSync('.localess');
      writeFileSync('.localess/credentials.json', JSON.stringify({ origin: ORIGIN, space: 'demo', token: TOKEN }));
    }
    stdout = [];
    stderr = [];
    vi.mocked(fetch).mockClear();
    vi.resetModules();
    const before = snapshot(dir);
    const { program } = await import('./program');
    await program.parseAsync(['node', 'localess', ...args]).catch(error => {
      if (error.message !== 'exit') throw error;
    });
    const after = snapshot(dir);
    const changed = [...after].filter(([path, content]) => before.get(path) !== content).map(([path]) => path);
    return { stdout, stderr, changed, requests: vi.mocked(fetch).mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${url}`) };
  }

  it('covers every command', () => {
    expect(Object.keys(COMMANDS).sort()).toEqual(Object.keys(COMMAND_REQUIREMENTS).sort());
  });

  it.each(Object.entries(COMMANDS))('%s: every connection and file change has a line', async (_, args) => {
    const { stderr: log, requests, changed } = await run([...args, '-v']);

    expect(requests.length).toBeGreaterThan(0);
    const logged = (line: RegExp) => log.flatMap(entry => line.exec(entry)?.[1] ?? []).sort();
    expect(logged(/\] → (\S+ \S+)/)).toEqual([...requests].sort());
    expect(logged(/\] ← 200 (\S+ \S+) \(\d+ ms\)/)).toEqual([...requests].sort());
    const slashes = (text: string) => text.replaceAll('\\', '/');
    for (const path of changed) {
      expect(log.filter(line => /\] (wrote|appended to) /.test(line) && slashes(line).includes(slashes(path)))).toHaveLength(1);
    }
    expect(log.join('\n')).not.toContain(TOKEN);
    expect(log.join('\n')).not.toContain(SECRET_TEXT);
  });

  it.each(Object.entries(COMMANDS))('%s: prints the same result with and without -v', async (_, args) => {
    const quiet = await run(args);
    const loud = await run([...args, '-v']);

    expect(quiet.stderr.filter(line => line.includes('[verbose]'))).toEqual([]);
    expect(quiet.stdout).toEqual(loud.stdout);
    expect(quiet.stdout.join('\n')).not.toMatch(/environment variables|credentials file|with options/);
  });
});
