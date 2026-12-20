import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getSchemas = vi.fn();
vi.mock('../../../client', () => ({ localessCliClient: () => ({ getSchemas }) }));
vi.mock('../../../session', () => ({
  getSession: async () => ({ isLoggedIn: true, token: 't'.repeat(20), space: 'space1', origin: 'http://localhost' }),
}));

import { schemaCommand } from '../index';

function writeEntry(): string {
  const dir = mkdtempSync(join(tmpdir(), 'localess-diff-'));
  const entry = join(dir, 'schemas.ts');
  writeFileSync(
    entry,
    `export const config = { schemas: [{ id: 'Button', type: 'node' as const, fields: [{ name: 'label', kind: 'text' as const }] }] };`
  );
  return entry;
}

describe('schema diff', () => {
  beforeEach(() => {
    vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    getSchemas.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it('exits 0 when everything is unchanged', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'text' }] }]);
    await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });
    expect(process.exit).not.toHaveBeenCalledWith(1);
  });

  it('exits 1 on drift', async () => {
    getSchemas.mockResolvedValue([]);
    await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('exits 1 when the remote has a stale schema not present locally', async () => {
    getSchemas.mockResolvedValue([
      { id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'text' }] },
      { id: 'Stale', type: 'node' },
    ]);
    await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('groups output by status and omits unchanged schemas by default', async () => {
    getSchemas.mockResolvedValue([
      { id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'text', required: true }] },
      { id: 'Stale', type: 'node' },
    ]);
    await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });

    const logs = vi.mocked(console.log).mock.calls.map(call => call.join(' '));
    expect(logs.some(line => line.includes('Different (1)'))).toBe(true);
    expect(logs.some(line => line.includes('Button'))).toBe(true);
    expect(logs.some(line => line.includes('Only in Localess (1)'))).toBe(true);
    expect(logs.some(line => line.includes('Unchanged'))).toBe(false);
  });

  it('also prints unchanged schemas with --all', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'text' }] }]);
    await schemaCommand.parseAsync(['diff', writeEntry(), '--all'], { from: 'user' });

    const logs = vi.mocked(console.log).mock.calls.map(call => call.join(' '));
    expect(logs.some(line => line.includes('Unchanged (1)'))).toBe(true);
    expect(logs.some(line => line.includes('Button'))).toBe(true);
  });

  it('prints the checks a push would fail, and exits 1', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'root' }]);
    await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });

    const errors = vi.mocked(console.error).mock.calls.map(call => call.join(' '));
    expect(errors).toContain('Localess would refuse a push:');
    expect(errors.some(line => line.includes("Schema 'Button': its type is root and can't change to node."))).toBe(true);
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('prints no push problems when the push would pass', async () => {
    getSchemas.mockResolvedValue([]);
    await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });

    const errors = vi.mocked(console.error).mock.calls.map(call => call.join(' '));
    expect(errors).not.toContain('Localess would refuse a push:');
    const logs = vi.mocked(console.log).mock.calls.map(call => call.join(' '));
    expect(logs.some(line => line.includes('Only in code (1)'))).toBe(true);
  });

  it('exits 2, not 1, when the space cannot be read', async () => {
    getSchemas.mockRejectedValue(new Error('network down'));
    await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });

    expect(console.error).toHaveBeenCalledWith('Failed to diff schemas: network down');
    expect(process.exit).toHaveBeenCalledWith(2);
    expect(process.exit).not.toHaveBeenCalledWith(1);
  });

  it('exits 2 when the entry file cannot be loaded', async () => {
    await schemaCommand.parseAsync(['diff', join(tmpdir(), 'localess-no-such-entry.ts')], { from: 'user' });

    expect(getSchemas).not.toHaveBeenCalled();
    expect(process.exit).toHaveBeenCalledWith(2);
  });

  it('exits 2 when the entry argument is missing', async () => {
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    vi.mocked(process.exit).mockImplementation((() => {
      throw new Error('exit');
    }) as never);

    await expect(schemaCommand.parseAsync(['diff'], { from: 'user' })).rejects.toThrow('exit');

    expect(process.exit).toHaveBeenCalledWith(2);
  });
});
