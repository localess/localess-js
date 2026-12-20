import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BEGIN_MARKER, END_MARKER } from './block';
import { agentsMdCommand } from './index';

const REACT_AGENTS = '# @localess/react — guide\n\nIntro.\n\n## Rules\n\n- Read `docs/setup.md`.\n';

describe('agents-md', () => {
  const cwd = process.cwd();
  let root: string;
  let stdout: string[];
  let stderr: string[];

  const write = (path: string, content: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  };
  const read = (path: string) => readFileSync(join(root, path), 'utf8');
  const installed = (name: string, files: Record<string, string>, version = '5.0.0', at = 'node_modules') => {
    write(`${at}/${name}/package.json`, JSON.stringify({ name, version }));
    for (const [file, content] of Object.entries(files)) write(`${at}/${name}/${file}`, content);
  };

  async function run(...args: string[]) {
    stdout = [];
    stderr = [];
    let code = 0;
    vi.spyOn(process, 'exit').mockImplementation((exitCode?: number | string | null) => {
      code = Number(exitCode ?? 0);
      throw new Error('exit');
    });
    await agentsMdCommand.parseAsync(args, { from: 'user' }).catch(error => {
      if (error.message !== 'exit') throw error;
    });
    return code;
  }

  beforeEach(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'localess-agents-md-')));
    mkdirSync(join(root, '.git'));
    process.chdir(root);
    vi.spyOn(console, 'log').mockImplementation((...args) => void stdout.push(args.join(' ')));
    vi.spyOn(console, 'error').mockImplementation((...args) => void stderr.push(args.join(' ')));
  });
  afterEach(() => {
    process.chdir(cwd);
    rmSync(root, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('creates AGENTS.md with each package guide inlined, and CLAUDE.md that imports it', async () => {
    write(
      'package.json',
      JSON.stringify({ dependencies: { '@localess/react': '^5', react: '^19' }, devDependencies: { '@localess/cli': '^5' } })
    );
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS, 'SKILL.md': 'redirect' });
    installed('@localess/cli', { 'SKILL.md': 'skill' }, '5.1.0');

    expect(await run()).toBe(0);

    const agents = read('AGENTS.md');
    expect(agents.startsWith(`${BEGIN_MARKER}\n`)).toBe(true);
    expect(agents.endsWith(`${END_MARKER}\n`)).toBe(true);
    expect(agents).toContain('### `@localess/react` 5.0.0\n\n#### Rules\n\n- Read `node_modules/@localess/react/docs/setup.md`.');
    expect(agents).toContain(
      '### `@localess/cli` 5.1.0\n\nBefore changing code that uses this package, read `node_modules/@localess/cli/SKILL.md`.'
    );
    expect(agents.indexOf('@localess/cli')).toBeLessThan(agents.indexOf('### `@localess/react`'));
    expect(read('CLAUDE.md')).toBe('@AGENTS.md\n');
    expect(stdout).toEqual([
      'Created AGENTS.md with the guides of @localess/cli 5.1.0, @localess/react 5.0.0.',
      'Created CLAUDE.md with `@AGENTS.md`, so Claude Code reads AGENTS.md.',
    ]);
  });

  it('keeps the rest of an existing AGENTS.md and changes nothing on a second run', async () => {
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });
    write('AGENTS.md', '# My app\r\n\r\nOur rules.\r\n');
    write('CLAUDE.md', 'Read @AGENTS.md first.\n');

    await run();
    const first = read('AGENTS.md');
    expect(first.startsWith(`# My app\r\n\r\nOur rules.\r\n\r\n${BEGIN_MARKER}\r\n`)).toBe(true);
    expect(read('CLAUDE.md')).toBe('Read @AGENTS.md first.\n');

    await run();
    expect(read('AGENTS.md')).toBe(first);
    expect(stdout).toEqual(['AGENTS.md is up to date (@localess/react 5.0.0).']);
  });

  it('adds the import to a CLAUDE.md that lacks it, and to .claude/CLAUDE.md with a path up', async () => {
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });
    write('.claude/CLAUDE.md', '# Team rules\n');

    await run();

    expect(read('.claude/CLAUDE.md')).toBe('# Team rules\n\n@../AGENTS.md\n');
    expect(existsSync(join(root, 'CLAUDE.md'))).toBe(false);
  });

  it('leaves CLAUDE.md alone with --no-claude-md', async () => {
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });

    await run('--no-claude-md');

    expect(existsSync(join(root, 'CLAUDE.md'))).toBe(false);
  });

  it('finds packages hoisted to the workspace root and writes paths relative to the project', async () => {
    write('package.json', JSON.stringify({ workspaces: ['apps/*'] }));
    write('apps/web/package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });

    expect(await run('--dir', 'apps/web')).toBe(0);

    expect(read('apps/web/AGENTS.md')).toContain('`../../node_modules/@localess/react/docs/setup.md`');
    expect(existsSync(join(root, 'AGENTS.md'))).toBe(false);
    expect(read('apps/web/CLAUDE.md')).toBe('@AGENTS.md\n');
    expect(existsSync(join(root, 'CLAUDE.md'))).toBe(false);
  });

  it('does not look above the repository root', async () => {
    mkdirSync(join(root, 'repo', '.git'), { recursive: true });
    write('repo/package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });

    expect(await run('--dir', 'repo')).toBe(1);
    expect(stderr).toEqual([
      'Not installed: @localess/react (listed in package.json). Install your dependencies, then run the command again.',
    ]);
  });

  it('writes nothing when a listed package is not installed', async () => {
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5', '@localess/vue': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });

    expect(await run()).toBe(1);

    expect(stderr).toEqual([
      'Not installed: @localess/vue (listed in package.json). Install your dependencies, then run the command again.',
    ]);
    expect(existsSync(join(root, 'AGENTS.md'))).toBe(false);
    expect(existsSync(join(root, 'CLAUDE.md'))).toBe(false);
  });

  it('explains Yarn Plug-n-Play when packages are not in node_modules', async () => {
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    write('.pnp.cjs', '');

    expect(await run()).toBe(1);
    expect(stderr[0]).toContain('nodeLinker: node-modules');
  });

  it('fails on a missing or broken package.json', async () => {
    expect(await run()).toBe(1);
    expect(stderr).toEqual(["No package.json in .. Run the command in your app's folder, or pass --dir."]);

    write('package.json', '{ nope');
    expect(await run()).toBe(1);
    expect(stderr[0]).toMatch(/^Cannot read package.json: /);
  });

  it('refuses a malformed block, naming the lines, and writes nothing', async () => {
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });
    write('AGENTS.md', `${BEGIN_MARKER}\nx\n`);

    expect(await run()).toBe(1);

    expect(stderr).toEqual([
      'AGENTS.md opens the Localess block on line 1, but no END:localess-agent-rules marker closes it, then run the command again. Nothing was written.',
    ]);
    expect(read('AGENTS.md')).toBe(`${BEGIN_MARKER}\nx\n`);
    expect(existsSync(join(root, 'CLAUDE.md'))).toBe(false);
  });

  it('--check passes when up to date and fails, writing nothing, when not', async () => {
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });

    expect(await run('--check')).toBe(1);
    expect(stderr).toEqual(['AGENTS.md does not match the installed @localess/react 5.0.0. Run `npx @localess/cli agents-md`.']);
    expect(existsSync(join(root, 'AGENTS.md'))).toBe(false);
    expect(existsSync(join(root, 'CLAUDE.md'))).toBe(false);

    await run();
    expect(await run('--check')).toBe(0);

    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS }, '5.1.0');
    const stale = read('AGENTS.md');
    expect(await run('--check')).toBe(1);
    expect(read('AGENTS.md')).toBe(stale);
  });

  it('--dry-run says what it would do and writes nothing', async () => {
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });

    expect(await run('--dry-run')).toBe(0);

    expect(stdout).toEqual([
      'Dry run: would create AGENTS.md with the guides of @localess/react 5.0.0.',
      'Dry run: would create CLAUDE.md with `@AGENTS.md`, so Claude Code reads AGENTS.md.',
    ]);
    expect(existsSync(join(root, 'AGENTS.md'))).toBe(false);
  });

  it('--dry-run leaves existing files as they are', async () => {
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });
    write('AGENTS.md', '# Mine\n');
    write('CLAUDE.md', '# Rules\n');

    await run('--dry-run');

    expect(read('AGENTS.md')).toBe('# Mine\n');
    expect(read('CLAUDE.md')).toBe('# Rules\n');
    expect(stdout).toEqual([
      'Dry run: would update AGENTS.md with the guides of @localess/react 5.0.0.',
      'Dry run: would add `@AGENTS.md` to CLAUDE.md, so Claude Code reads AGENTS.md.',
    ]);
  });

  it('refuses to append the block after a code fence the file never closes, naming the path from the working directory', async () => {
    write('apps/web/package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });
    write('apps/web/AGENTS.md', '# App\n\n```sh\nnpm test\n');

    expect(await run('--dir', 'apps/web')).toBe(1);

    expect(stderr).toEqual([
      `${join('apps', 'web', 'AGENTS.md')} has a code fence opened on line 3 that is never closed, so the block would land inside it; close the fence, then run the command again. Nothing was written.`,
    ]);
    expect(read('apps/web/AGENTS.md')).toBe('# App\n\n```sh\nnpm test\n');
  });

  it('counts the right relative import in .claude/CLAUDE.md', async () => {
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });
    write('.claude/CLAUDE.md', '@AGENTS.md\n');

    await run();

    expect(read('.claude/CLAUDE.md')).toBe('@AGENTS.md\n\n@../AGENTS.md\n');
  });

  it('--remove takes the block out, and deletes AGENTS.md when nothing else is left', async () => {
    write('AGENTS.md', `# Mine\n\n${BEGIN_MARKER}\nx\n${END_MARKER}\n`);
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));

    await run('--remove');
    expect(read('AGENTS.md')).toBe('# Mine\n');

    write('AGENTS.md', `${BEGIN_MARKER}\nx\n${END_MARKER}\n`);
    write('CLAUDE.md', '@AGENTS.md\n');
    await run('--remove');
    expect(existsSync(join(root, 'AGENTS.md'))).toBe(false);
    expect(stderr).toEqual(['CLAUDE.md still imports AGENTS.md, which no longer exists: remove that line if nothing else needs it.']);
  });

  it('removes the block once the project no longer depends on a Localess package', async () => {
    write('package.json', JSON.stringify({ dependencies: { react: '^19' } }));
    write('AGENTS.md', `# Mine\n\n${BEGIN_MARKER}\nx\n${END_MARKER}\n`);

    await run();

    expect(read('AGENTS.md')).toBe('# Mine\n');
  });

  it('warns about lines that still name a SKILL.md the block replaces', async () => {
    write('package.json', JSON.stringify({ dependencies: { '@localess/react': '^5' } }));
    installed('@localess/react', { 'AGENTS.md': REACT_AGENTS });
    write('CLAUDE.md', '@AGENTS.md\n@node_modules/@localess/react/SKILL.md\n');

    await run();

    expect(stderr).toEqual([
      'CLAUDE.md:2 names the SKILL.md of @localess/react, which now only points to its AGENTS.md. The Localess block covers it: remove the line.',
    ]);
    expect(read('CLAUDE.md')).toBe('@AGENTS.md\n@node_modules/@localess/react/SKILL.md\n');
  });
});
