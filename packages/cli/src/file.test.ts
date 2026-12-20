import { chmod, mkdir, mkdtemp, readFile as nodeReadFile, rm, stat, writeFile as nodeWriteFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ensureGitignore, fileExists, readFile, writeFile } from './file';

vi.mock('node:fs/promises', async () => {
  const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises');
  return {
    ...actual,
    chmod: vi.fn(actual.chmod),
    mkdir: vi.fn(actual.mkdir),
    writeFile: vi.fn(actual.writeFile),
  };
});

describe('fileExists', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'localess-cli-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('returns false for a missing file', async () => {
    expect(await fileExists(join(dir, 'missing.txt'))).toBe(false);
  });

  it('returns true for an existing file', async () => {
    const filePath = join(dir, 'present.txt');
    await writeFile(filePath, 'hello');
    expect(await fileExists(filePath)).toBe(true);
  });
});

describe('writeFile / readFile', () => {
  let dir: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    dir = await mkdtemp(join(tmpdir(), 'localess-cli-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('creates missing parent directories and writes the file content', async () => {
    const filePath = join(dir, 'nested', 'deep', 'file.json');

    await writeFile(filePath, JSON.stringify({ a: 1 }));

    expect(await readFile(filePath)).toBe(JSON.stringify({ a: 1 }));
  });

  it('writes a bare file name to the current directory', async () => {
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      await writeFile('bare.json', '{}');
      expect(await readFile(join(dir, 'bare.json'))).toBe('{}');
    } finally {
      process.chdir(cwd);
    }
  });

  it('overwrites existing file content', async () => {
    const filePath = join(dir, 'file.txt');
    await writeFile(filePath, 'first');
    await writeFile(filePath, 'second');

    expect(await readFile(filePath)).toBe('second');
  });

  it('writes the file even when an explicit mode option is provided', async () => {
    const filePath = join(dir, 'secret.json');

    await writeFile(filePath, '{}', { mode: 0o600 });

    expect(await readFile(filePath)).toBe('{}');
  });

  it('sets the mode on a file that already exists with a wider one', async () => {
    const filePath = join(dir, 'credentials.json');
    await nodeWriteFile(filePath, 'old', { mode: 0o644 });

    await writeFile(filePath, '{}', { mode: 0o600 });

    expect(await readFile(filePath)).toBe('{}');
    expect(chmod).toHaveBeenCalledWith(filePath, 0o600);
    // Windows keeps only a read-only flag, so the bits can only be read back elsewhere.
    if (process.platform !== 'win32') expect((await stat(filePath)).mode & 0o777).toBe(0o600);
  });

  it('leaves the mode alone when none is asked for', async () => {
    await writeFile(join(dir, 'de.json'), '{}');

    expect(chmod).not.toHaveBeenCalled();
  });

  it('propagates the error when creating the parent directory fails', async () => {
    vi.mocked(mkdir).mockRejectedValueOnce(new Error('EACCES: permission denied'));
    const filePath = join(dir, 'nested', 'file.json');

    await expect(writeFile(filePath, '{}')).rejects.toThrow('EACCES: permission denied');
  });

  it('propagates the error when writing the file fails', async () => {
    vi.mocked(nodeWriteFile).mockRejectedValueOnce(new Error('ENOSPC: no space left on device'));
    const filePath = join(dir, 'file.json');

    await expect(writeFile(filePath, '{}')).rejects.toThrow('ENOSPC: no space left on device');
  });
});

describe('ensureGitignore', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'localess-cli-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('creates a .gitignore file with the entry when none exists', async () => {
    await ensureGitignore(dir, '.localess');

    const content = await nodeReadFile(join(dir, '.gitignore'), 'utf-8');
    expect(content).toBe('.localess\n');
  });

  it('appends the entry to an existing .gitignore that lacks a trailing newline', async () => {
    await writeFile(join(dir, '.gitignore'), 'node_modules');
    await ensureGitignore(dir, '.localess');

    const content = await nodeReadFile(join(dir, '.gitignore'), 'utf-8');
    expect(content).toBe('node_modules\n.localess\n');
  });

  it('appends the entry to an existing .gitignore that already ends with a newline', async () => {
    await writeFile(join(dir, '.gitignore'), 'node_modules\n');
    await ensureGitignore(dir, '.localess');

    const content = await nodeReadFile(join(dir, '.gitignore'), 'utf-8');
    expect(content).toBe('node_modules\n.localess\n');
  });

  it('tells whether it changed the file', async () => {
    expect(await ensureGitignore(dir, '.localess')).toBe(true);
    expect(await ensureGitignore(dir, '.localess')).toBe(false);
  });

  it('does not duplicate an entry that is already present', async () => {
    await writeFile(join(dir, '.gitignore'), '.localess\n');
    await ensureGitignore(dir, '.localess');

    const content = await nodeReadFile(join(dir, '.gitignore'), 'utf-8');
    expect(content).toBe('.localess\n');
  });
});
