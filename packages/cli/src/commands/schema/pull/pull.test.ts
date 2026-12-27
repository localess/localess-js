import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getSchemas = vi.fn();
vi.mock('../../../client', () => ({ localessCliClient: () => ({ getSchemas }) }));
vi.mock('../../../session', () => ({
  getSession: async () => ({ isLoggedIn: true, token: 't'.repeat(20), space: 'space1', origin: 'http://localhost' }),
}));

import { schemaCommand } from '../index';
import { PULL_MARKER } from './emitter';

describe('schema pull', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'localess-pull-'));
    vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('writes definition files and index.ts', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'text' }] }]);
    await schemaCommand.parseAsync(['pull', '--path', dir], { from: 'user' });
    expect(readdirSync(dir).sort()).toEqual(['button.ts', 'index.ts']);
    expect(vi.mocked(console.log).mock.calls).toEqual([[`Wrote 2 files to ${dir} (1 schema and index.ts)`]]);
    expect(readFileSync(join(dir, 'button.ts'), 'utf8')).toContain('defineSchema');
  });

  it('deletes stale marked files and preserves unmarked files', async () => {
    writeFileSync(join(dir, 'old.ts'), `${PULL_MARKER}\n// previously pulled`);
    writeFileSync(join(dir, 'mine.ts'), `// my helper, no marker`);
    getSchemas.mockResolvedValue([]);
    await schemaCommand.parseAsync(['pull', '--path', dir], { from: 'user' });
    const names = readdirSync(dir);
    expect(names).not.toContain('old.ts');
    expect(names).toContain('mine.ts');
  });

  it('overwrites a previously pulled file whose content changed', async () => {
    writeFileSync(join(dir, 'button.ts'), `${PULL_MARKER}\n// old content`);
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'node', fields: [] }]);
    await schemaCommand.parseAsync(['pull', '--path', dir], { from: 'user' });
    expect(readFileSync(join(dir, 'button.ts'), 'utf8')).toContain('defineSchema');
  });

  it('passes --print-width through to the emitter', async () => {
    getSchemas.mockResolvedValue([
      {
        id: 'Button',
        type: 'node',
        fields: [{ name: 'type', kind: 'option', displayName: 'Type', required: true, source: 'ButtonType' }],
      },
    ]);
    await schemaCommand.parseAsync(['pull', '--path', dir, '--print-width', '140'], { from: 'user' });
    expect(readFileSync(join(dir, 'button.ts'), 'utf8')).toContain(
      `defineField({ name: 'type', kind: 'option', displayName: 'Type', required: true, source: 'ButtonType' }),`
    );
  });

  it.each(['abc', '0', '-5', '100px', '1.5', ''])('refuses --print-width %j before any request', async value => {
    vi.mocked(process.exit).mockImplementation((() => {
      throw new Error('exit');
    }) as never);
    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    getSchemas.mockClear();

    await expect(schemaCommand.parseAsync(['pull', '--path', dir, '--print-width', value], { from: 'user' })).rejects.toThrow('exit');

    expect(process.exit).toHaveBeenCalledWith(1);
    expect(String(stderr.mock.calls[0]?.[0])).toContain('Expected a positive whole number.');
    expect(getSchemas).not.toHaveBeenCalled();
    expect(readdirSync(dir)).toEqual([]);
  });

  it('defaults --print-width to 80 when not provided', async () => {
    getSchemas.mockResolvedValue([
      {
        id: 'Button',
        type: 'node',
        fields: [{ name: 'type', kind: 'option', displayName: 'Type', required: true, source: 'ButtonType' }],
      },
    ]);
    await schemaCommand.parseAsync(['pull', '--path', dir], { from: 'user' });
    expect(readFileSync(join(dir, 'button.ts'), 'utf8')).toContain('defineField({\n');
  });

  it('passes --ts-extensions through to the emitter, and leaves the ending out without it', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'node', fields: [] }]);
    await schemaCommand.parseAsync(['pull', '--path', dir, '--ts-extensions'], { from: 'user' });
    expect(readFileSync(join(dir, 'index.ts'), 'utf8')).toContain(`from './button.ts';`);
    await schemaCommand.parseAsync(['pull', '--path', dir], { from: 'user' });
    expect(readFileSync(join(dir, 'index.ts'), 'utf8')).toContain(`from './button';`);
  });

  it('skips a same-named file that lacks the marker and reports it', async () => {
    writeFileSync(join(dir, 'button.ts'), `// hand-written, not from pull`);
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'node', fields: [] }]);
    const warnSpy = vi.mocked(console.warn);
    await schemaCommand.parseAsync(['pull', '--path', dir], { from: 'user' });
    expect(readFileSync(join(dir, 'button.ts'), 'utf8')).toBe('// hand-written, not from pull');
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('button.ts'));
    expect(console.log).toHaveBeenCalledWith(`Wrote 1 file to ${dir} (0 schemas and index.ts)`);
  });
});
