import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getSchemas = vi.fn();
const getPushLosses = vi.fn();
const getLeftOut = vi.fn();
const getDeprecations = vi.fn();
vi.mock('../../../client', () => ({ localessCliClient: () => ({ getSchemas, getPushLosses, getLeftOut, getDeprecations }) }));
vi.mock('../../../session', () => ({
  getSession: async () => ({ isLoggedIn: true, token: 't'.repeat(20), space: 'space1', origin: 'http://localhost' }),
}));

import { schemaCommand } from '../index';

/** The code's schemas; `more`: what else its field says. */
function writeEntry(more = ''): string {
  const dir = mkdtempSync(join(tmpdir(), 'localess-diff-'));
  const entry = join(dir, 'schemas.ts');
  writeFileSync(
    entry,
    `export const config = { schemas: [{ id: 'Button', type: 'node' as const, fields: [{ name: 'label', kind: 'text' as const, ${more} }] }] };`
  );
  return entry;
}

describe('schema diff', () => {
  beforeEach(() => {
    vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    getSchemas.mockReset();
    getPushLosses.mockReset().mockResolvedValue([]);
    getLeftOut.mockReset().mockResolvedValue([]);
    getDeprecations.mockReset().mockResolvedValue([]);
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

  it('says what uses a schema that is not in the code, unless the Localess is too old to', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    getSchemas.mockResolvedValue([{ id: 'Stale', type: 'node' }]);
    const none = { count: 0, first: [] };
    getLeftOut.mockResolvedValueOnce([{ id: 'Stale', usage: { fields: [], contents: none, blocks: none }, onlyWith: [] }]);
    await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });
    const text = warn.mock.calls.join('\n');
    expect(text).toContain('Stale   not used');
    expect(text).toContain('--delete-schemas-not-in-code');

    warn.mockClear();
    getLeftOut.mockResolvedValueOnce(undefined);
    await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });
    expect(warn).not.toHaveBeenCalled();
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

  describe('of a schema that differs', () => {
    const home = { count: 1, first: [{ name: 'Home', fullSlug: 'home' }] };
    const lines = () => vi.mocked(console.log).mock.calls.map(call => call.join(' '));

    beforeEach(() => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      getSchemas.mockResolvedValue([
        {
          id: 'Button',
          type: 'node',
          fields: [
            { name: 'label', kind: 'number' },
            { name: 'old', kind: 'text' },
            { name: 'unused', kind: 'text' },
          ],
        },
      ]);
    });

    it('prints each change, and marks those that take content off the website', async () => {
      getPushLosses.mockResolvedValue([
        {
          id: 'Button',
          losses: [
            { reason: 'kind-mismatch', field: 'label', documents: home },
            { reason: 'field-removed', field: 'old', documents: home },
          ],
        },
      ]);
      await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });

      const index = lines().findIndex(it => it.includes('~ Button'));
      expect(lines().slice(index + 1, index + 4)).toEqual([
        '      ~ field label: kind "number" → "text" ⚠ values no longer fit',
        '      - field old (text): in Localess, not in your code; a push deletes it ⚠ takes content off your website',
        '      - field unused (text): in Localess, not in your code; a push deletes it',
      ]);
      const warnings = vi.mocked(console.warn).mock.calls.map(call => call.join(' '));
      expect(warnings.some(it => it.includes('Button.old is deleted or renamed: 1 document (home)'))).toBe(true);
      expect(process.exit).toHaveBeenCalledExactlyOnceWith(1);
    });

    const warnings = () => vi.mocked(console.warn).mock.calls.map(call => call.join(' '));
    const unknown = 'This Localess can not say whether the push takes content off your website: 5.4.0 and later can.';

    it('prints the changes without marks for a Localess that can not say what is lost, and says so', async () => {
      getPushLosses.mockResolvedValue(undefined);
      await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });
      expect(lines().some(it => it.includes('- field old (text)'))).toBe(true);
      expect(lines().some(it => it.includes('⚠'))).toBe(false);
      expect(warnings()).toEqual([unknown]);
    });

    it('says why a `deprecated` stays different on such a Localess', async () => {
      getPushLosses.mockResolvedValue(undefined);
      await schemaCommand.parseAsync(['diff', writeEntry('deprecated: true')], { from: 'user' });
      expect(warnings()).toEqual(['`deprecated` needs Localess 5.4.0 or later: this Localess would drop it from Button.label.', unknown]);
    });

    it('says that it did not check for lost content, and why, when a push would be refused', async () => {
      const notChecked = 'Not checked whether the push takes content off your website: fix these first.';
      const errors = () => vi.mocked(console.error).mock.calls.map(call => call.join(' '));
      await schemaCommand.parseAsync(['diff', writeEntry("displayName: 'x'.repeat(51)")], { from: 'user' });
      expect(errors()[0]).toBe('A push would stop at these validation errors:');
      expect(errors()[1]).toMatch(/^ {2}field\/\S+ Button\.label — /);
      expect(warnings()).toEqual([notChecked]);

      vi.mocked(console.warn).mockClear();
      await schemaCommand.parseAsync(['diff', writeEntry("name: 'label', kind: 'text' as const }, { name: 'label'")], { from: 'user' });
      expect(errors()).toContain('Localess would refuse a push:');
      expect(warnings()).toEqual([notChecked]);
      expect(getPushLosses).not.toHaveBeenCalled();
      expect(process.exit).toHaveBeenCalledWith(1);
    });

    it('marks old translations that come back', async () => {
      getPushLosses.mockResolvedValue([{ id: 'Button', losses: [{ reason: 'translations-restored', field: 'label', documents: home }] }]);
      await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });
      expect(lines().some(it => it.includes('field label') && it.includes('⚠ brings old translations back'))).toBe(true);
    });
  });

  describe('of a space with something deprecated', () => {
    const output = () => vi.mocked(console.log).mock.calls.map(call => call.join(' '));
    const run = (value: object = { name: 'Red', value: 'red', deprecated: true }) => {
      getSchemas.mockResolvedValue([
        { id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'text' }] },
        { id: 'Colors', type: 'enum', values: [value] },
      ]);
      return schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });
    };

    it('says what still uses each', async () => {
      getDeprecations.mockResolvedValue([
        { schema: 'Banner', usage: { documents: 3, fields: 1 }, fields: [], values: [] },
        { schema: 'Colors', usage: { documents: 0, fields: 2 }, fields: [], values: [{ value: 'red', documents: 0 }] },
        { schema: 'Old', usage: { documents: 0, fields: 0 }, fields: [], values: [] },
        { schema: 'Page', fields: [{ name: 'teaser', documents: 1 }], values: [] },
      ]);
      await run();
      const all = output();
      expect(all.slice(all.findIndex(it => it.includes('Deprecated in Localess')) + 1)).toEqual([
        '  Banner: 3 documents left, used by 1 field',
        '  Colors: used by 2 fields',
        '  Colors "red": not used any more, can be deleted',
        '  Old: not used any more, can be deleted',
        '  Page.teaser: 1 document left',
      ]);
    });

    it('says nothing of it for a Localess that can not, and does not ask without any', async () => {
      getDeprecations.mockResolvedValue(undefined);
      await run();
      expect(getDeprecations).toHaveBeenCalledTimes(1);
      await run({ name: 'Red', value: 'red' });
      expect(getDeprecations).toHaveBeenCalledTimes(1);
      expect(output().join('\n')).not.toContain('Deprecated in Localess');
    });
  });

  it('does not ask what is lost when a push would send nothing', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'text' }] }]);
    await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });
    expect(getPushLosses).not.toHaveBeenCalled();
  });

  it('says of new schemas alone that an older Localess would drop `deprecated`, where the push stops', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    getSchemas.mockResolvedValue([]);
    getPushLosses.mockResolvedValue(undefined);
    await schemaCommand.parseAsync(['diff', writeEntry('deprecated: true')], { from: 'user' });
    expect(warn.mock.calls).toEqual([['`deprecated` needs Localess 5.4.0 or later: this Localess would drop it from Button.label.']]);

    warn.mockClear();
    await schemaCommand.parseAsync(['diff', writeEntry()], { from: 'user' });
    expect(warn).not.toHaveBeenCalled();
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
