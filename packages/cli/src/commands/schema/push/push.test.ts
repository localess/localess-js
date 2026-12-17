import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getSchemas = vi.fn();
const pushSchemas = vi.fn();
vi.mock('../../../client', () => ({ localessCliClient: () => ({ getSchemas, pushSchemas }) }));
vi.mock('../../../session', () => ({
  getSession: async () => ({ isLoggedIn: true, token: 't'.repeat(20), space: 'space1', origin: 'http://localhost' }),
}));
import { schemaCommand } from '../index';

function writeEntry(): string {
  const dir = mkdtempSync(join(tmpdir(), 'localess-push-'));
  const entry = join(dir, 'schemas.ts');
  writeFileSync(
    entry,
    `export const config = { schemas: [{ id: 'Button', type: 'NODE' as const, fields: [{ name: 'label', kind: 'TEXT' as const }] }] };`
  );
  return entry;
}

const okResponse = {
  message: 'ok',
  counts: { created: 1, updated: 0, unchanged: 0 },
  ids: { created: ['Button'], updated: [] },
};

describe('schema push', () => {
  beforeEach(() => {
    vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    getSchemas.mockReset().mockResolvedValue([]);
    pushSchemas.mockReset().mockResolvedValue(okResponse);
  });
  afterEach(() => vi.restoreAllMocks());

  const logs = () => vi.mocked(console.log).mock.calls.map(call => call.join(' '));
  const errors = () => vi.mocked(console.error).mock.calls.map(call => call.join(' '));

  it("sends the code's schemas", async () => {
    await schemaCommand.parseAsync(['push', writeEntry()], { from: 'user' });
    expect(pushSchemas).toHaveBeenCalledWith([expect.objectContaining({ id: 'Button' })]);
    expect(logs()).toContain('ok');
  });

  it('--dry-run sends nothing and exits 0', async () => {
    await schemaCommand.parseAsync(['push', writeEntry(), '--dry-run'], { from: 'user' });
    expect(pushSchemas).not.toHaveBeenCalled();
    expect(logs()).toContain('Dry run: would create 1, update 0 schemas (0 unchanged). Nothing was sent.');
    expect(process.exit).not.toHaveBeenCalledWith(1);
  });

  it('sends after a dry run (the option does not carry over to the next run)', async () => {
    const entry = writeEntry();
    await schemaCommand.parseAsync(['push', entry, '--dry-run'], { from: 'user' });
    expect(pushSchemas).not.toHaveBeenCalled();
    await schemaCommand.parseAsync(['push', entry], { from: 'user' });
    expect(pushSchemas).toHaveBeenCalledTimes(1);
  });

  it('sends nothing when every schema is unchanged', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'NODE', fields: [{ name: 'label', kind: 'TEXT' }] }]);
    await schemaCommand.parseAsync(['push', writeEntry()], { from: 'user' });
    expect(pushSchemas).not.toHaveBeenCalled();
    expect(logs()).toContain('No schemas to create or update (1 unchanged).');
  });

  it('refuses a type change before sending', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'ROOT' }]);
    await schemaCommand.parseAsync(['push', writeEntry()], { from: 'user' });
    expect(pushSchemas).not.toHaveBeenCalled();
    expect(errors()).toContain(
      "Schema 'Button': its type is ROOT and can't change to NODE. Use a new name, or delete the schema in the app first."
    );
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('refuses a type change in a dry run too', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'ROOT' }]);
    await schemaCommand.parseAsync(['push', writeEntry(), '--dry-run'], { from: 'user' });
    expect(pushSchemas).not.toHaveBeenCalled();
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('keeps schemas only in Localess, with a warning', async () => {
    getSchemas.mockResolvedValue([{ id: 'Stale', type: 'NODE' }]);
    await schemaCommand.parseAsync(['push', writeEntry()], { from: 'user' });
    const warnings = vi.mocked(console.warn).mock.calls.map(call => call.join(' '));
    expect(warnings).toContain('1 schema only in Localess is kept. Delete it in the app if you no longer need it.');
    expect(pushSchemas).toHaveBeenCalledWith([expect.objectContaining({ id: 'Button' })]);
  });

  it('refuses --delete as an unknown option', async () => {
    vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('exit');
    }) as never);
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    await expect(schemaCommand.parseAsync(['push', writeEntry(), '--delete'], { from: 'user' })).rejects.toThrow('exit');
    expect(process.exit).toHaveBeenCalledWith(1);
    expect(pushSchemas).not.toHaveBeenCalled();
  });

  it('prints unchanged schemas with --all', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'NODE', fields: [{ name: 'label', kind: 'TEXT' }] }]);
    await schemaCommand.parseAsync(['push', writeEntry(), '--all'], { from: 'user' });

    const logs = vi.mocked(console.log).mock.calls.map(call => call.join(' '));
    expect(logs.some(line => line.includes('Unchanged (1)'))).toBe(true);
  });

  it('warns when the server result does not match the local prediction', async () => {
    pushSchemas.mockResolvedValue({
      message: 'ok',
      counts: { created: 0, updated: 0, unchanged: 1 },
      ids: { created: [], updated: [] },
    });
    await schemaCommand.parseAsync(['push', writeEntry()], { from: 'user' });

    const logs = vi.mocked(console.log).mock.calls.map(call => call.join(' '));
    expect(logs.some(line => line.includes('Prediction mismatch'))).toBe(true);
    expect(logs.some(line => line.includes('Button: predicted "create", server reported "unchanged"'))).toBe(true);
  });

  it('does not warn when the server result matches the local prediction', async () => {
    await schemaCommand.parseAsync(['push', writeEntry()], { from: 'user' });

    const logs = vi.mocked(console.log).mock.calls.map(call => call.join(' '));
    expect(logs.some(line => line.includes('Prediction mismatch'))).toBe(false);
  });

  it('aborts without pushing when validation fails', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'localess-push-'));
    const entry = join(dir, 'schemas.ts');
    writeFileSync(entry, `export const config = { schemas: [{ id: '1bad', type: 'NODE' as const }] };`);
    await schemaCommand.parseAsync(['push', entry], { from: 'user' });
    expect(pushSchemas).not.toHaveBeenCalled();
    expect(process.exit).toHaveBeenCalledWith(1);
  });
});
