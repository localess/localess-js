import { beforeEach, describe, expect, it, vi } from 'vitest';

const confirmMock = vi.fn();
vi.mock('@inquirer/prompts', () => ({
  confirm: (...args: unknown[]) => confirmMock(...args),
}));
vi.mock('../../../client', () => ({
  localessCliClient: vi.fn(),
}));
vi.mock('../../../file', () => ({
  readFile: vi.fn(),
}));
vi.mock('../../../session', () => ({
  getSession: vi.fn(),
}));

import { localessCliClient } from '../../../client';
import { readFile } from '../../../file';
import { getSession } from '../../../session';
import { translationPushCommand } from './index';

/** A space with the locales `en` (its default) and `de`, the keys `a.one` / `a.two` / `old.key`, `en` values for all three and `de` values for `a.one` only. */
function mockClient(overrides: Record<string, ReturnType<typeof vi.fn>> = {}) {
  const answer = (verb: string) =>
    vi.fn().mockImplementation(async (...args: unknown[]) => {
      const sent = Array.isArray(args[args.length - 1]) ? (args[args.length - 1] as string[]) : Object.keys(args[1] as object);
      return { message: `${sent.length} keys ${verb}`, keys: sent, skipped: [] };
    });
  const client = {
    getSpace: vi.fn().mockResolvedValue({
      id: 'space-1',
      locales: [
        { id: 'en', name: 'English' },
        { id: 'de', name: 'German' },
      ],
      defaultLocale: { id: 'en', name: 'English' },
    }),
    getTranslationKeys: vi.fn().mockResolvedValue(['a.one', 'a.two', 'old.key']),
    getTranslationValues: vi
      .fn()
      .mockImplementation(async (locale: string) =>
        locale === 'en' ? { 'a.one': 'One', 'a.two': 'Two', 'old.key': 'Old' } : { 'a.one': 'Eins' }
      ),
    createTranslationKeys: answer('created'),
    updateTranslationValues: answer('updated'),
    deleteTranslationKeys: answer('deleted'),
    ...overrides,
  };
  vi.mocked(localessCliClient).mockReturnValue(client as unknown as ReturnType<typeof localessCliClient>);
  return client;
}

function loggedIn() {
  vi.mocked(getSession).mockResolvedValue({ isLoggedIn: true, origin: 'https://cms.example.com', space: 'space-1', token: 'token-123' });
}

function file(content: unknown) {
  vi.mocked(readFile).mockResolvedValue(JSON.stringify(content));
}

/** process.exit throws, so a command stops where it exits. */
function exits() {
  return vi.spyOn(process, 'exit').mockImplementation(() => {
    throw new Error('exit');
  });
}

const push = (args: string[]) => translationPushCommand.parseAsync(args, { from: 'user' });

/** No write of any kind was sent. */
function expectNoWrite(client: ReturnType<typeof mockClient>) {
  expect(client.createTranslationKeys).not.toHaveBeenCalled();
  expect(client.updateTranslationValues).not.toHaveBeenCalled();
  expect(client.deleteTranslationKeys).not.toHaveBeenCalled();
}

describe('translationPushCommand', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    confirmMock.mockResolvedValue(true);
    process.stdin.isTTY = true;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  const logs = () =>
    vi
      .mocked(console.log)
      .mock.calls.map(call => call.join(' '))
      .join('\n');

  it.each(['not-a-real-type', 'delete-missing-value', 'delete-missing'])('rejects --type %s without checking the session', async type => {
    const errorSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const exitSpy = exits();

    await expect(push(['en', '-p', 'translations.json', '-t', type])).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Allowed choices are add-missing, update-existing, delete-missing-key'));
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(getSession).not.toHaveBeenCalled();
  });

  it('rejects an unknown --format instead of reading the file as flat', async () => {
    const errorSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const exitSpy = exits();

    await expect(push(['en', '-p', 'translations.json', '-f', 'xml'])).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Allowed choices are flat, nested'));
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(getSession).not.toHaveBeenCalled();
  });

  it('names a missing file in one line', async () => {
    loggedIn();
    vi.mocked(readFile).mockRejectedValue(Object.assign(new Error('ENOENT'), { code: 'ENOENT', path: 'gone.json' }));
    mockClient();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exits();

    await expect(push(['en', '-p', 'gone.json'])).rejects.toThrow('exit');

    expect(errorSpy.mock.calls).toEqual([['Failed to push translations to Localess: File not found: gone.json']]);
  });

  it('logs an error and exits with code 1 when not logged in', async () => {
    vi.mocked(getSession).mockResolvedValue({ isLoggedIn: false });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = exits();

    await expect(push(['en', '-p', 'translations.json'])).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith('Not logged in');
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(localessCliClient).not.toHaveBeenCalled();
  });

  describe('a locale the space does not have', () => {
    it.each([
      ['with new keys', { 'b.new': 'Nouveau' }, []],
      ['with nothing to add', { 'a.one': 'Un' }, []],
      ['with --dry-run', { 'b.new': 'Nouveau' }, ['--dry-run']],
      ['with update-existing', { 'a.one': 'Un' }, ['-t', 'update-existing', '--yes']],
      ['with delete-missing-key', { 'a.one': 'Un' }, ['-t', 'delete-missing-key', '--yes']],
    ])('%s: names the locales of the space, exits 1 and reads no translations', async (_, content, args) => {
      loggedIn();
      file(content);
      const client = mockClient();
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const exitSpy = exits();

      await expect(push(['fr', '-p', 'fr.json', ...args])).rejects.toThrow('exit');

      expect(errorSpy).toHaveBeenCalledWith(
        'Locale "fr" is not in this space. Its locales: en, de. Add it in the app first, in Settings → Locales.'
      );
      expect(exitSpy).toHaveBeenCalledWith(1);
      expect(client.getTranslationKeys).not.toHaveBeenCalled();
      expect(client.getTranslationValues).not.toHaveBeenCalled();
      expectNoWrite(client);
    });
  });

  describe('add-missing (the default)', () => {
    it('sends only the keys the space lacks, with their values, without asking', async () => {
      loggedIn();
      file({ 'a.one': 'One', 'b.new': 'New' });
      const client = mockClient();

      await push(['en', '-p', 'en.json']);

      expect(localessCliClient).toHaveBeenCalledWith({ origin: 'https://cms.example.com', spaceId: 'space-1', token: 'token-123' });
      expect(client.createTranslationKeys).toHaveBeenCalledWith('en', { 'b.new': 'New' });
      expect(client.getTranslationValues).not.toHaveBeenCalled();
      expect(confirmMock).not.toHaveBeenCalled();
      expect(logs()).toContain('1 keys created');
    });

    it('flattens a nested file first', async () => {
      loggedIn();
      file({ b: { new: 'New' } });
      const client = mockClient();

      await push(['en', '-p', 'en.json', '-f', 'nested']);

      expect(client.createTranslationKeys).toHaveBeenCalledWith('en', { 'b.new': 'New' });
    });

    it('names new keys outside the key rule and sends nothing', async () => {
      loggedIn();
      file({ 'b.new': 'New', 'bad key': 'x', 'a.one': 'not new' });
      const client = mockClient();
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      exits();

      await expect(push(['en', '-p', 'en.json'])).rejects.toThrow('exit');

      expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('bad key'));
      expectNoWrite(client);
    });
  });

  it.each([
    ['an empty value', { 'b.new': '' }],
    ['a number', { 'b.new': 1 }],
    ['a nested object in a flat file', { b: { new: 'New' } }],
  ])('refuses %s before any request, naming the key', async (_, content) => {
    loggedIn();
    file(content);
    const client = mockClient();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exits();

    await expect(push(['en', '-p', 'en.json'])).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining(Object.keys(content)[0]));
    expect(client.getTranslationKeys).not.toHaveBeenCalled();
    expectNoWrite(client);
  });

  // A root array's "keys" are 0, 1, …: delete-missing-key would plan the deletion of every key in the space.
  it.each([
    ['an array', ['a', 'b']],
    ['a string', 'text'],
    ['null', null],
  ])('refuses a file whose root is %s, before any request', async (_, content) => {
    loggedIn();
    file(content);
    const client = mockClient();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = exits();

    await expect(push(['en', '-p', 'en.json', '-t', 'delete-missing-key', '--yes'])).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('JSON object'));
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(client.getTranslationKeys).not.toHaveBeenCalled();
    expectNoWrite(client);
  });

  it('names the non-string values of a nested file instead of sending them as text', async () => {
    loggedIn();
    file({ b: { ok: 'Fine', num: 5, nil: null, list: ['x'] } });
    const client = mockClient();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exits();

    await expect(push(['en', '-p', 'en.json', '-f', 'nested'])).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith('Values must be non-empty strings: b.num, b.nil, b.list');
    expectNoWrite(client);
  });

  describe('update-existing', () => {
    it('lists the keys whose value differs or is missing, asks, then sends only those', async () => {
      loggedIn();
      file({ 'a.one': 'Eins', 'a.two': 'Zwei', 'b.new': 'Neu' });
      const client = mockClient();

      await push(['de', '-p', 'de.json', '-t', 'update-existing']);

      expect(client.getTranslationValues).toHaveBeenCalledWith('de');
      expect(confirmMock).toHaveBeenCalledWith(expect.objectContaining({ default: false }));
      expect(client.updateTranslationValues).toHaveBeenCalledWith('de', { 'a.two': 'Zwei' });
      expect(logs()).toContain('a.two');
    });

    it('aborts without sending when the user declines', async () => {
      loggedIn();
      file({ 'a.two': 'Zwei' });
      const client = mockClient();
      confirmMock.mockResolvedValue(false);
      const exitSpy = exits();

      await expect(push(['de', '-p', 'de.json', '-t', 'update-existing'])).rejects.toThrow('exit');

      expect(logs()).toContain('Aborted.');
      expect(exitSpy).toHaveBeenCalledWith(1);
      expectNoWrite(client);
    });

    it('stops at once without a terminal, as in a pipeline', async () => {
      loggedIn();
      file({ 'a.two': 'Zwei' });
      const client = mockClient();
      process.stdin.isTTY = false;
      exits();
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      await expect(push(['de', '-p', 'de.json', '-t', 'update-existing'])).rejects.toThrow('exit');

      expect(error).toHaveBeenCalledWith('Nothing was sent: run it in a terminal to confirm, or with --yes.');
      expect(confirmMock).not.toHaveBeenCalled();
      expectNoWrite(client);
    });

    it('does not ask with --yes', async () => {
      loggedIn();
      file({ 'a.two': 'Zwei' });
      const client = mockClient();

      await push(['de', '-p', 'de.json', '-t', 'update-existing', '--yes']);

      expect(confirmMock).not.toHaveBeenCalled();
      expect(client.updateTranslationValues).toHaveBeenCalledWith('de', { 'a.two': 'Zwei' });
    });
  });

  describe('delete-missing-key', () => {
    it('with the default locale, sends the space keys absent from the file after asking', async () => {
      loggedIn();
      file({ 'a.one': 'One', 'a.two': 'Two' });
      const client = mockClient();

      await push(['en', '-p', 'en.json', '-t', 'delete-missing-key']);

      expect(confirmMock).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('every locale') }));
      expect(client.deleteTranslationKeys).toHaveBeenCalledWith(['old.key']);
    });

    // `push de` (add-missing) creates `de.only` with a `de` value alone, so `pull en` leaves it out of en.json.
    it('keeps a key with no value in the default locale and says so', async () => {
      loggedIn();
      file({ 'a.one': 'One', 'a.two': 'Two' });
      const client = mockClient({
        getTranslationKeys: vi.fn().mockResolvedValue(['a.one', 'a.two', 'de.only', 'old.key']),
      });

      await push(['en', '-p', 'en.json', '-t', 'delete-missing-key', '--yes']);

      expect(client.getTranslationValues).toHaveBeenCalledWith('en');
      expect(client.deleteTranslationKeys).toHaveBeenCalledWith(['old.key']);
      expect(logs()).toContain('Not deleting 1 key with no "en" value');
      expect(logs()).toContain('de.only');
    });

    it('sends nothing when every missing key lacks a default-locale value', async () => {
      loggedIn();
      file({ 'a.one': 'One', 'a.two': 'Two', 'old.key': 'Old' });
      const client = mockClient({
        getTranslationKeys: vi.fn().mockResolvedValue(['a.one', 'a.two', 'old.key', 'de.only']),
      });

      await push(['en', '-p', 'en.json', '-t', 'delete-missing-key', '--yes']);

      expect(logs()).toContain('de.only');
      expect(logs()).toContain('No translations to delete');
      expectNoWrite(client);
    });

    // `pull -f nested` drops `a` beside `a.one` (a value and an object at once), so the file never has it.
    it('with a nested file, keeps a key that is the parent of a file key and says so', async () => {
      loggedIn();
      file({ a: { one: 'One', two: 'Two' } });
      const client = mockClient({
        getTranslationKeys: vi.fn().mockResolvedValue(['a', 'a.one', 'a.two', 'old.key']),
        getTranslationValues: vi.fn().mockResolvedValue({ a: 'A', 'a.one': 'One', 'a.two': 'Two', 'old.key': 'Old' }),
      });

      await push(['en', '-p', 'en.json', '-f', 'nested', '-t', 'delete-missing-key', '--yes']);

      expect(client.deleteTranslationKeys).toHaveBeenCalledWith(['old.key']);
      expect(logs()).toContain("Not deleting 1 key that a nested file can't hold beside its child keys: a");
    });

    it('with a flat file, deletes a parent key the file left out', async () => {
      loggedIn();
      file({ 'a.one': 'One', 'a.two': 'Two', 'old.key': 'Old' });
      const client = mockClient({
        getTranslationKeys: vi.fn().mockResolvedValue(['a', 'a.one', 'a.two', 'old.key']),
        getTranslationValues: vi.fn().mockResolvedValue({ a: 'A', 'a.one': 'One', 'a.two': 'Two', 'old.key': 'Old' }),
      });

      await push(['en', '-p', 'en.json', '-t', 'delete-missing-key', '--yes']);

      expect(client.deleteTranslationKeys).toHaveBeenCalledWith(['a']);
    });

    it('with another locale, names the default locale and reads nothing else', async () => {
      loggedIn();
      file({ 'a.one': 'Eins' });
      const client = mockClient();
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const exitSpy = exits();

      await expect(push(['de', '-p', 'de.json', '-t', 'delete-missing-key'])).rejects.toThrow('exit');

      expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('"en"'));
      expect(exitSpy).toHaveBeenCalledWith(1);
      expect(client.getTranslationKeys).not.toHaveBeenCalled();
      expectNoWrite(client);
    });
  });

  describe('delete-missing-key safeguards', () => {
    it('refuses when the space answer has no default locale to check against', async () => {
      loggedIn();
      file({ 'a.one': 'One' });
      const client = mockClient({ getSpace: vi.fn().mockResolvedValue({ id: 'space-1', locales: [{ id: 'en', name: 'English' }] }) });
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      exits();

      await expect(push(['en', '-p', 'en.json', '-t', 'delete-missing-key', '--yes'])).rejects.toThrow('exit');

      expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('default locale'));
      expect(client.getTranslationKeys).not.toHaveBeenCalled();
      expectNoWrite(client);
    });

    it('refuses a file with no keys, even with --yes: it would delete every key', async () => {
      loggedIn();
      file({});
      const client = mockClient();
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      exits();

      await expect(push(['en', '-p', 'en.json', '-t', 'delete-missing-key', '--yes'])).rejects.toThrow('exit');

      expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('no keys'));
      expectNoWrite(client);
    });
  });

  it('names a value longer than Localess takes, before any request', async () => {
    loggedIn();
    file({ 'b.new': 'x'.repeat(10_001), 'b.ok': 'x'.repeat(10_000) });
    const client = mockClient();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exits();

    await expect(push(['en', '-p', 'en.json'])).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith('Values longer than 10000 characters: b.new');
    expect(client.getTranslationKeys).not.toHaveBeenCalled();
  });

  it('refuses a change larger than one request can carry, naming the size, and sends nothing', async () => {
    loggedIn();
    // 600 values of 9 000 characters: about 5.4 MB, over Localess's 5 MiB request limit.
    file(Object.fromEntries(Array.from({ length: 600 }, (_, i) => [`big.k${i}`, 'x'.repeat(9_000)])));
    const client = mockClient();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exits();

    await expect(push(['en', '-p', 'en.json'])).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('5 MB'));
    expectNoWrite(client);
  });

  it.each([
    [99_998, false],
    [99_999, true],
  ])('with %i new keys, refuses more than one request can hold: %s', async (count, refused) => {
    loggedIn();
    file(Object.fromEntries(Array.from({ length: count }, (_, i) => [`k${i}`, 'x'])));
    const client = mockClient();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    exits();

    if (refused) {
      await expect(push(['en', '-p', 'en.json'])).rejects.toThrow('exit');
      expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('The change has 99999 keys; Localess takes at most 99998'));
      expectNoWrite(client);
    } else {
      await push(['en', '-p', 'en.json']);
      expect(errorSpy).not.toHaveBeenCalled();
      expect(client.createTranslationKeys).toHaveBeenCalledTimes(1);
    }
  });

  it('names a "__proto__" key of a nested file as an invalid new key', async () => {
    loggedIn();
    vi.mocked(readFile).mockResolvedValue('{"__proto__":"x","b":{"new":"New"}}');
    const client = mockClient();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    exits();

    await expect(push(['en', '-p', 'en.json', '-f', 'nested'])).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Invalid translation keys: __proto__'));
    expectNoWrite(client);
  });

  it('--dry-run prints the plan and sends nothing, without asking', async () => {
    loggedIn();
    file({ 'a.one': 'One' });
    const client = mockClient();

    await push(['en', '-p', 'en.json', '-t', 'delete-missing-key', '--dry-run']);

    expect(logs()).toContain('Dry run: would delete');
    expect(logs()).toContain('old.key');
    expect(console.warn).not.toHaveBeenCalled();
    expect(confirmMock).not.toHaveBeenCalled();
    expectNoWrite(client);
  });

  it('says when there is nothing to do and sends nothing', async () => {
    loggedIn();
    file({ 'a.one': 'One' });
    const client = mockClient();

    await push(['en', '-p', 'en.json']);

    expect(logs()).toContain('No translations to add for locale "en".');
    expectNoWrite(client);
  });

  it('prints the keys Localess skipped (changed since the read)', async () => {
    loggedIn();
    file({ 'b.new': 'New', 'c.new': 'C' });
    mockClient({
      createTranslationKeys: vi.fn().mockResolvedValue({ message: '1 key created', keys: ['b.new'], skipped: ['c.new'] }),
    });

    await push(['en', '-p', 'en.json']);

    expect(logs()).toContain('1 key created');
    expect(logs()).toMatch(/Skipped.*c\.new/s);
  });

  it('exits 1 when sending fails', async () => {
    loggedIn();
    file({ 'b.new': 'New' });
    mockClient({ createTranslationKeys: vi.fn().mockRejectedValue(new Error('network down')) });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = exits();

    await expect(push(['en', '-p', 'en.json'])).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith('Failed to push translations to Localess: network down');
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
