import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getSchemas = vi.fn();
const pushSchemas = vi.fn();
const getPushLosses = vi.fn();
const getLeftOut = vi.fn();
const confirm = vi.fn();
vi.mock('@inquirer/prompts', () => ({ confirm: (options: unknown) => confirm(options) }));
vi.mock('../../../client', () => ({ localessCliClient: () => ({ getSchemas, getPushLosses, getLeftOut, pushSchemas }) }));
vi.mock('../../../session', () => ({
  getSession: async () => ({ isLoggedIn: true, token: 't'.repeat(20), space: 'space1', origin: 'http://localhost' }),
}));
import { schemaCommand } from '../index';

// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[\d+m/g;

function writeEntry(): string {
  const dir = mkdtempSync(join(tmpdir(), 'localess-push-'));
  const entry = join(dir, 'schemas.ts');
  writeFileSync(
    entry,
    `export const config = { schemas: [{ id: 'Button', type: 'node' as const, fields: [{ name: 'label', kind: 'text' as const }] }] };`
  );
  return entry;
}

const okResponse = {
  message: 'ok',
  counts: { created: 1, updated: 0, unchanged: 0 },
  ids: { created: ['Button'], updated: [] },
};

describe('schema push', () => {
  const terminal = process.stdin.isTTY;
  beforeEach(() => {
    process.stdin.isTTY = true;
    vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    getSchemas.mockReset().mockResolvedValue([]);
    getPushLosses.mockReset().mockResolvedValue([]);
    getLeftOut.mockReset().mockResolvedValue([]);
    confirm.mockReset().mockResolvedValue(false);
    pushSchemas.mockReset().mockResolvedValue(okResponse);
  });
  afterEach(() => {
    process.stdin.isTTY = terminal;
    vi.restoreAllMocks();
  });

  const logs = () => vi.mocked(console.log).mock.calls.map(call => call.join(' '));
  const errors = () => vi.mocked(console.error).mock.calls.map(call => call.join(' '));

  it("sends the code's schemas", async () => {
    await schemaCommand.parseAsync(['push', writeEntry()], { from: 'user' });
    expect(pushSchemas).toHaveBeenCalledWith([expect.objectContaining({ id: 'Button' })], [], []);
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
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'text' }] }]);
    await schemaCommand.parseAsync(['push', writeEntry()], { from: 'user' });
    expect(pushSchemas).not.toHaveBeenCalled();
    expect(logs()).toContain('No schemas to create or update (1 unchanged).');
  });

  it('refuses a type change before sending', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'root' }]);
    await schemaCommand.parseAsync(['push', writeEntry()], { from: 'user' });
    expect(pushSchemas).not.toHaveBeenCalled();
    expect(errors()).toContain(
      "Schema 'Button': its type is root and can't change to node. Use a new name, or delete the schema in the app first."
    );
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('refuses a type change in a dry run too', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'root' }]);
    await schemaCommand.parseAsync(['push', writeEntry(), '--dry-run'], { from: 'user' });
    expect(pushSchemas).not.toHaveBeenCalled();
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  describe('of a space with schemas that are not in the code', () => {
    const none = { count: 0, first: [] };
    const documents = (count: number) => ({
      count,
      first: ['a', 'b', 'c', 'd', 'e'].slice(0, count).map(it => ({ name: it, fullSlug: it })),
    });
    const leftOut = (id: string, usage: object = {}, onlyWith: string[] = []) => ({
      id,
      usage: { fields: [], contents: none, blocks: none, ...usage },
      onlyWith,
    });
    const banner = { blocks: documents(2), fields: [{ schema: 'Page', field: 'body' }] };
    // Without what `validate` says about the code itself.
    const warnings = () =>
      vi
        .mocked(console.warn)
        .mock.calls.map(call => call.join(' '))
        .filter(it => !it.startsWith('WARNING'));
    const run = (...options: string[]) => schemaCommand.parseAsync(['push', writeEntry(), ...options], { from: 'user' });
    const withOption = (...options: string[]) => run('--delete-schemas-not-in-code', ...options);
    const deleting = (...deleted: string[]) => ({
      ...okResponse,
      message: `Created 1, updated 0, deleted ${deleted.length} schemas (0 unchanged)`,
      ids: { created: ['Button'], updated: [], deleted },
    });

    beforeEach(() => {
      getSchemas.mockResolvedValue([
        { id: 'LandingPage', type: 'root' },
        { id: 'Banner', type: 'node', deprecated: true },
        { id: 'OldFooter', type: 'node', deprecated: true },
        { id: 'PressKit', type: 'root' },
      ]);
      getLeftOut.mockResolvedValue([
        leftOut('LandingPage', { contents: documents(7) }),
        leftOut('Banner', banner),
        leftOut('OldFooter'),
        leftOut('PressKit'),
      ]);
      pushSchemas.mockResolvedValue(deleting('OldFooter'));
    });

    it('keeps them, says what uses each, and what to do about it', async () => {
      await run();
      expect(getLeftOut).toHaveBeenCalledWith([expect.objectContaining({ id: 'Button' })]);
      expect(warnings().map(it => it.replace(ANSI, ''))).toEqual([
        '\n⚠ Not in your code, kept in Localess:',
        '  LandingPage   7 documents (a, b, c, d, e, and 2 more)',
        '  Banner        deprecated, 2 documents left (a, b), used by Page.body',
        '  OldFooter     deprecated, not used any more',
        '  PressKit      not used',
        'Still used? Keep it in your code with `deprecated: true` until nothing uses it.',
        'Delete the unused ones with `schema push` and --delete-schemas-not-in-code.',
      ]);
      expect(confirm).not.toHaveBeenCalled();
      expect(pushSchemas).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({ id: 'Button' })], [], []);
      expect(process.exit).not.toHaveBeenCalled();
    });

    it('asks nothing about them when there are none', async () => {
      getSchemas.mockResolvedValue([]);
      await withOption();
      expect(getLeftOut).not.toHaveBeenCalled();
      expect(pushSchemas).toHaveBeenCalledTimes(1);
      expect(warnings()).toEqual([]);
    });

    it('deletes the unused ones when asked to: a deprecated one at once, another after a yes, a used one never', async () => {
      await withOption('--accept-data-loss');
      const text = warnings().join('\n');
      expect(text).toContain('LandingPage   7 documents (a, b, c, d, e, and 2 more): kept');
      expect(text).toContain('Banner        deprecated, 2 documents left (a, b), used by Page.body: kept');
      expect(text).toContain('OldFooter     deprecated, not used any more: will be deleted');
      expect(text).toContain('PressKit      not used, but not deprecated: asks first');
      expect(confirm).toHaveBeenCalledExactlyOnceWith({
        message: 'PressKit is not deprecated. A colleague may have just made it in the app. Delete it?',
        default: false,
      });
      expect(pushSchemas.mock.calls[0][2]).toEqual(['OldFooter']);
      expect(logs()).toContain('Kept: LandingPage, Banner (in use), PressKit (not deprecated)');
      expect(process.exit).not.toHaveBeenCalled();

      confirm.mockResolvedValue(true);
      pushSchemas.mockResolvedValue(deleting('OldFooter', 'PressKit'));
      await withOption();
      expect(pushSchemas.mock.calls[1][2]).toEqual(['OldFooter', 'PressKit']);
      expect(logs().at(-1)).toBe('Kept: LandingPage, Banner (in use)');
    });

    it('asks nothing in a pipeline, and keeps what is not deprecated whatever the options', async () => {
      process.stdin.isTTY = false;
      await withOption('--accept-data-loss');
      expect(confirm).not.toHaveBeenCalled();
      expect(pushSchemas.mock.calls[0][2]).toEqual(['OldFooter']);
      expect(warnings().join('\n')).toContain('PressKit      not used, but not deprecated: kept');
      expect(warnings().join('\n')).toContain('mark the others in the app first');
      expect(process.exit).not.toHaveBeenCalled();
    });

    it('names one that Localess kept because it is used by now, not one that was gone already', async () => {
      pushSchemas.mockResolvedValue({ ...deleting(), kept: [leftOut('OldFooter', { contents: documents(1) })] });
      await withOption();
      expect(logs()).toContain('Kept: LandingPage, Banner, OldFooter (in use), PressKit (not deprecated)');

      pushSchemas.mockResolvedValue(deleting());
      await withOption();
      expect(logs().at(-1)).toBe('Kept: LandingPage, Banner (in use), PressKit (not deprecated)');
    });

    describe('one of which another one names, that is not deprecated', () => {
      beforeEach(() => {
        getSchemas.mockResolvedValue([
          { id: 'Icon', type: 'node', deprecated: true },
          { id: 'OldFooter', type: 'node', deprecated: true },
          { id: 'PressKit', type: 'root' },
        ]);
        // PressKit lists OldFooter, which lists Icon.
        getLeftOut.mockResolvedValue([leftOut('Icon', {}, ['OldFooter']), leftOut('OldFooter', {}, ['PressKit']), leftOut('PressKit')]);
      });

      it('keeps both in a pipeline, as its preview and dry run say', async () => {
        process.stdin.isTTY = false;
        await withOption('--dry-run');
        expect(warnings().join('\n')).toContain('Icon        deprecated, used only by OldFooter: kept');
        expect(warnings().join('\n')).toContain('OldFooter   deprecated, used only by PressKit: kept');
        expect(logs()).toContain('Dry run: would create 1, update 0, delete 0 schemas (0 unchanged). Nothing was sent.');

        pushSchemas.mockResolvedValue(deleting());
        await withOption();
        expect(pushSchemas.mock.calls[0][2]).toEqual([]);
        expect(logs().at(-1)).toBe('Kept: Icon (used by OldFooter), OldFooter (used by PressKit), PressKit (not deprecated)');
      });

      it('deletes them with it after a yes, and none of them after a no', async () => {
        await withOption();
        expect(warnings().join('\n')).toContain('OldFooter   deprecated, used only by PressKit: deleted only with it');
        expect(pushSchemas.mock.calls[0][2]).toEqual([]);

        confirm.mockResolvedValue(true);
        await withOption();
        expect(pushSchemas.mock.calls[1][2]).toEqual(['Icon', 'OldFooter', 'PressKit']);
      });
    });

    it('deletes also when there is nothing to create or update, and sends nothing when nothing goes', async () => {
      const button = { id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'text' }] };
      getSchemas.mockResolvedValue([button, { id: 'OldFooter', type: 'node', deprecated: true }]);
      getLeftOut.mockResolvedValue([leftOut('OldFooter')]);
      await withOption();
      expect(getPushLosses).not.toHaveBeenCalled();
      expect(pushSchemas.mock.calls[0].slice(1)).toEqual([[], ['OldFooter']]);

      getSchemas.mockResolvedValue([button, { id: 'PressKit', type: 'root' }]);
      getLeftOut.mockResolvedValue([leftOut('PressKit')]);
      await withOption();
      getLeftOut.mockResolvedValue([leftOut('PressKit', { contents: documents(1) })]);
      await withOption();
      expect(pushSchemas).toHaveBeenCalledTimes(1);
      expect(logs().filter(it => it === 'No schemas to create, update or delete (1 unchanged).')).toHaveLength(2);
      expect(logs()).toContain('Kept: PressKit (not deprecated)');
    });

    it('counts only those that need no yes in a dry run, which asks and deletes nothing', async () => {
      await withOption('--dry-run');
      expect(logs()).toContain('Dry run: would create 1, update 0, delete 1 schemas (0 unchanged). Nothing was sent.');
      expect(confirm).not.toHaveBeenCalled();
      expect(pushSchemas).not.toHaveBeenCalled();
    });

    it('deletes nothing when the push is refused for what it takes off the website', async () => {
      getPushLosses.mockResolvedValue([{ id: 'Button', losses: [{ reason: 'field-removed', field: 'old', documents: documents(1) }] }]);
      await withOption();
      expect(confirm).toHaveBeenCalledExactlyOnceWith({ message: 'Push anyway?', default: false });
      expect(pushSchemas).not.toHaveBeenCalled();
    });

    it('keeps them on a Localess before 5.4.0, and stops with the option', async () => {
      getLeftOut.mockResolvedValue(undefined);
      await run();
      expect(warnings()).toContain('4 schemas only in Localess are kept. Delete them in the app if you no longer need them.');
      expect(pushSchemas).toHaveBeenCalledTimes(1);

      await withOption();
      expect(errors()[0]).toContain('--delete-schemas-not-in-code needs Localess 5.4.0 or later');
      expect(process.exit).toHaveBeenCalledExactlyOnceWith(1);
      expect(pushSchemas).toHaveBeenCalledTimes(1);
    });
  });

  describe('that takes content off the website', () => {
    const documents = { count: 7, first: ['a', 'b', 'c', 'd', 'e'].map(it => ({ name: it, fullSlug: it })) };
    const home = { count: 1, first: [{ name: 'Home', fullSlug: 'home' }] };
    const warnings = () => vi.mocked(console.warn).mock.calls.map(call => call.join(' '));
    const run = (...options: string[]) => schemaCommand.parseAsync(['push', writeEntry(), ...options], { from: 'user' });
    const found = [
      {
        id: 'Button',
        losses: [
          { reason: 'field-removed', field: 'old', documents },
          { reason: 'kind-changed', field: 'body', documents: home },
          { reason: 'kind-mismatch', field: 'size', documents: home },
          { reason: 'untranslated', field: 'title', documents: home },
          { reason: 'source-changed', field: 'color', documents: home },
          { reason: 'schema-unlisted', field: 'items', schema: 'Card', documents: home },
          { reason: 'something-new', field: 'later', documents: home },
        ],
      },
      { id: 'Colors', losses: [{ reason: 'value-removed', value: 'red', documents: home }] },
    ];
    const notAccepted = 'The push takes content off your website: run it in a terminal to confirm, or with --accept-data-loss.';
    const stored = (field: object) => [
      {
        id: 'Button',
        type: 'node',
        fields: [
          { name: 'label', kind: 'text' },
          { name: 'old', kind: 'text', ...field },
        ],
      },
    ];

    beforeEach(() => {
      getSchemas.mockResolvedValue(stored({}));
      getPushLosses.mockResolvedValue(found);
    });

    it('says which, asks, and sends nothing on no', async () => {
      await run();
      const text = warnings().join('\n');
      expect(text).toContain('Content will disappear from your website');
      expect(text).toContain('Button.old is deleted or renamed: 7 documents (a, b, c, d, e, and 2 more)');
      expect(text).toContain('Button.body changes its kind, which can not take the content: 1 document (home)');
      expect(text).toContain(
        'Button.title is no longer translatable, its translations go (from a draft too, at its next save): 1 document (home)'
      );
      expect(text).toContain('Button.color takes its options from another enum, without the chosen ones: 1 document (home)');
      expect(text).toContain('Colors no longer has the value "red": 1 document (home)');
      expect(text).toContain('Button.later: something-new: 1 document (home)');
      // Nothing goes there: said apart.
      expect(text.split('Values stay on your website, but no longer fit their field:')[1]).toMatch(
        /^\S*\s+Button\.size changes its kind: 1 document \(home\)/
      );
      expect(text).toContain('Button.items no longer allows Card: 1 document (home)');
      expect(text).toContain('Keep the block, field or value in code with `deprecated: true`');
      expect(confirm).toHaveBeenCalledWith({ message: 'Push anyway?', default: false });
      expect(pushSchemas).not.toHaveBeenCalled();
      expect(process.exit).toHaveBeenCalledWith(1);
    });

    it('sends on yes, with what was accepted, and with --accept-data-loss without asking', async () => {
      confirm.mockResolvedValue(true);
      await run();
      expect(pushSchemas).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({ id: 'Button' })], found, []);
      confirm.mockClear();
      await run('--accept-data-loss');
      expect(confirm).not.toHaveBeenCalled();
      expect(pushSchemas).toHaveBeenCalledTimes(2);
      expect(warnings().filter(it => it.includes('Button.old'))).toHaveLength(2);
    });

    it('says it in a dry run without asking, which fails unless --accept-data-loss accepts it', async () => {
      await run('--dry-run', '--accept-data-loss');
      expect(process.exit).not.toHaveBeenCalled();
      await run('--dry-run');
      expect(warnings().join('\n')).toContain('Button.old is deleted or renamed');
      expect(errors()).toContain(notAccepted);
      expect(confirm).not.toHaveBeenCalled();
      expect(pushSchemas).not.toHaveBeenCalled();
      expect(process.exit).toHaveBeenCalledExactlyOnceWith(1);
    });

    it('does not point at deprecating a field, a value or a block that already is', async () => {
      const colors = (it: object) => ({ id: 'Colors', type: 'enum', values: [{ name: 'Red', value: 'red', ...it }] });
      const card = { id: 'Card', type: 'node', deprecated: true };
      getSchemas.mockResolvedValue([...stored({ deprecated: true }), colors({}), card]);
      await run('--accept-data-loss');
      expect(warnings().join('\n')).toContain('Keep the value in code with `deprecated: true`');
      vi.mocked(console.warn).mockClear();
      getSchemas.mockResolvedValue([...stored({ deprecated: true }), colors({ deprecated: true }), card]);
      await run('--accept-data-loss');
      expect(warnings().join('\n')).not.toContain('deprecated: true');
    });

    it('stops at once without a terminal, as in a pipeline, and does not ask', async () => {
      process.stdin.isTTY = false;
      await run();
      expect(errors()).toEqual([notAccepted]);
      expect(logs()).not.toContain('Aborted.');
      expect(confirm).not.toHaveBeenCalled();
      expect(pushSchemas).not.toHaveBeenCalled();
      expect(process.exit).toHaveBeenCalledExactlyOnceWith(1);
    });

    it.each([
      [['kind-mismatch'], 'leaves values that no longer fit their field'],
      [['translations-restored'], 'brings old translations back to your website'],
      [
        ['kind-mismatch', 'translations-restored'],
        'brings old translations back to your website and leaves values that no longer fit their field',
      ],
      [['kind-mismatch', 'field-removed'], 'takes content off your website'],
    ])('names what it does when it stops: %j', async (reasons, does) => {
      getPushLosses.mockResolvedValue([{ id: 'Button', losses: reasons.map(reason => ({ reason, field: 'old', documents: home })) }]);
      await run('--dry-run');
      expect(errors()).toEqual([`The push ${does}: run it in a terminal to confirm, or with --accept-data-loss.`]);
    });

    it('says from which kind to which, and to add a new field instead, unless the old one is deprecated', async () => {
      const size = (more: object = {}) => [{ id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'number', ...more }] }];
      getSchemas.mockResolvedValue(size());
      getPushLosses.mockResolvedValue([{ id: 'Button', losses: [{ reason: 'kind-mismatch', field: 'label', documents: home }] }]);
      const advice = 'Better: keep Button.label as number with `deprecated: true`, and add a new text field for the values.';
      await run();
      expect(warnings().join('\n')).toContain('Button.label changes from number to text: 1 document (home)');
      expect(warnings()).toContain(advice);

      vi.mocked(console.warn).mockClear();
      getSchemas.mockResolvedValue(size({ deprecated: true }));
      await run();
      expect(warnings()).not.toContain(advice);
    });

    it('says apart that old translations come back', async () => {
      getPushLosses.mockResolvedValue([{ id: 'Button', losses: [{ reason: 'translations-restored', field: 'old', documents: home }] }]);
      await run();
      const text = warnings().join('\n');
      expect(text).toMatch(/Old translations will come back to your website.*\n.*Button\.old is translatable again: 1 document \(home\)/);
      expect(text).not.toContain('disappear');
      expect(text).not.toContain('deprecated: true');
    });

    it('warns that it takes off a `deprecated` the code does not have, not of what it deletes', async () => {
      const gone = { deprecated: true };
      const values = [{ name: 'Red', value: 'red', ...gone }];
      getPushLosses.mockResolvedValue([]);
      getSchemas.mockResolvedValue([
        {
          id: 'Button',
          type: 'node',
          ...gone,
          fields: [
            { name: 'label', kind: 'text', ...gone },
            { name: 'old', kind: 'text', ...gone },
          ],
        },
        { id: 'Colors', type: 'enum', values },
      ]);
      await run();
      expect(warnings()).toContain(
        'The push takes `deprecated` off Button, Button.label. Marked in the app? Then add it to your code first.'
      );
      expect(pushSchemas).toHaveBeenCalledTimes(1);
    });

    it('says only that it is aborted on Ctrl+C', async () => {
      confirm.mockRejectedValue(Object.assign(new Error('closed with SIGINT'), { name: 'ExitPromptError' }));
      await run();
      expect(errors()).toEqual(['Aborted.']);
      expect(pushSchemas).not.toHaveBeenCalled();
    });

    it('says that a Localess before 5.4.0 can not tell, and pushes', async () => {
      getPushLosses.mockResolvedValue(undefined);
      await run();
      expect(warnings().join('\n')).toContain('can not say whether the push takes content off your website');
      expect(pushSchemas).toHaveBeenCalledTimes(1);
    });
  });

  it('refuses anything deprecated for a Localess that would drop it', async () => {
    getPushLosses.mockResolvedValue(undefined);
    const entry = join(mkdtempSync(join(tmpdir(), 'localess-push-')), 'schemas.ts');
    writeFileSync(
      entry,
      `export const config = { schemas: [
        { id: 'Button', type: 'node', deprecated: true, fields: [{ name: 'label', kind: 'text', deprecated: true }] },
        { id: 'Colors', type: 'enum', values: [{ name: 'Red', value: 'red', deprecated: true }, { name: 'Blue', value: 'blue' }] },
      ] };`
    );
    for (const options of [[], ['--dry-run'], ['--accept-data-loss']]) {
      await schemaCommand.parseAsync(['push', entry, ...options], { from: 'user' });
      expect(errors().join('\n')).toContain(
        '`deprecated` needs Localess 5.4.0 or later: this Localess would drop it from Button, Button.label, Colors "red".'
      );
    }
    expect(pushSchemas).not.toHaveBeenCalled();
    expect(process.exit).toHaveBeenCalledTimes(3);
  });

  it.each(['--delete', '--yes', '-y'])('refuses %s as an unknown option', async option => {
    vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('exit');
    }) as never);
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    await expect(schemaCommand.parseAsync(['push', writeEntry(), option], { from: 'user' })).rejects.toThrow('exit');
    expect(process.exit).toHaveBeenCalledWith(1);
    expect(pushSchemas).not.toHaveBeenCalled();
  });

  it('prints unchanged schemas with --all', async () => {
    getSchemas.mockResolvedValue([{ id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'text' }] }]);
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
    writeFileSync(entry, `export const config = { schemas: [{ id: '1bad', type: 'node' as const }] };`);
    await schemaCommand.parseAsync(['push', entry], { from: 'user' });
    expect(pushSchemas).not.toHaveBeenCalled();
    expect(process.exit).toHaveBeenCalledWith(1);
  });
});
