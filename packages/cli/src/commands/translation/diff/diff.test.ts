import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getTranslationValues = vi.fn();
const getSpace = vi.fn();
vi.mock('../../../client', () => ({ localessCliClient: () => ({ getTranslationValues, getSpace }) }));
vi.mock('../../../file', () => ({ readFile: vi.fn() }));
vi.mock('../../../session', () => ({
  getSession: async () => ({ isLoggedIn: true, token: 't'.repeat(20), space: 'space1', origin: 'http://localhost' }),
}));

import { readFile } from '../../../file';
import { translationCommand } from '../index';

describe('translations diff', () => {
  beforeEach(() => {
    vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    getTranslationValues.mockReset();
    getSpace.mockReset();
    getSpace.mockResolvedValue({ locales: [{ id: 'en' }, { id: 'de' }] });
    vi.mocked(readFile).mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it('exits 0 when everything is unchanged', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ 'nav.home': 'Home' }));
    getTranslationValues.mockResolvedValue({ 'nav.home': 'Home' });

    await translationCommand.parseAsync(['diff', 'en', '-p', 'translations.json'], { from: 'user' });

    expect(process.exit).not.toHaveBeenCalledWith(1);
  });

  it('exits 1 when a local value differs from the remote value', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ 'nav.home': 'Home page' }));
    getTranslationValues.mockResolvedValue({ 'nav.home': 'Home' });

    await translationCommand.parseAsync(['diff', 'en', '-p', 'translations.json'], { from: 'user' });

    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('exits 1 when the remote has a stale key not present locally', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ 'nav.home': 'Home' }));
    getTranslationValues.mockResolvedValue({ 'nav.home': 'Home', 'nav.stale': 'Stale' });

    await translationCommand.parseAsync(['diff', 'en', '-p', 'translations.json'], { from: 'user' });

    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('converts a nested local file to flat before diffing', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ nav: { home: 'Home' } }));
    getTranslationValues.mockResolvedValue({ 'nav.home': 'Home' });

    await translationCommand.parseAsync(['diff', 'en', '-p', 'translations.json', '-f', 'nested'], { from: 'user' });

    expect(process.exit).not.toHaveBeenCalledWith(1);
  });

  it('exits 2 when the local translations file fails schema validation', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ 'nav.home': 123 }));
    getTranslationValues.mockResolvedValue({});

    await translationCommand.parseAsync(['diff', 'en', '-p', 'translations.json'], { from: 'user' });

    expect(console.error).toHaveBeenCalledWith('Values must be strings: nav.home');
    expect(process.exit).toHaveBeenCalledWith(2);
  });

  it('refuses a number, null or list in a nested file as push does, instead of comparing it as text', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ cart: { count: 5, title: null, ok: 'OK' }, tags: ['a', 'b'] }));
    getTranslationValues.mockResolvedValue({ 'cart.count': '5', 'cart.title': 'null', 'cart.ok': 'OK', tags: 'a,b' });

    await translationCommand.parseAsync(['diff', 'en', '-p', 'en.json', '-f', 'nested'], { from: 'user' });

    expect(console.error).toHaveBeenCalledWith('Values must be strings: cart.count, cart.title, tags');
    expect(process.exit).toHaveBeenCalledWith(2);
    expect(getTranslationValues).not.toHaveBeenCalled();
  });

  it.each(['--raw', '--draft'])('no longer knows %s: it always compares with the stored values', async option => {
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    vi.mocked(process.exit).mockImplementation((() => {
      throw new Error('exit');
    }) as never);

    await expect(translationCommand.parseAsync(['diff', 'de', '-p', 'de.json', option], { from: 'user' })).rejects.toThrow('exit');

    expect(process.exit).toHaveBeenCalledWith(2);
    expect(readFile).not.toHaveBeenCalled();
  });

  it.each([
    ['flat', '["a"]'],
    ['nested', '["a"]'],
    ['nested', 'null'],
  ])('refuses a %s file that is not a JSON object: %s', async (format, content) => {
    vi.mocked(readFile).mockResolvedValue(content);

    await translationCommand.parseAsync(['diff', 'en', '-p', 'en.json', '-f', format], { from: 'user' });

    expect(console.error).toHaveBeenCalledWith('Failed to diff translations: en.json must be a JSON object of key → value');
    expect(process.exit).toHaveBeenCalledWith(2);
  });

  it('names a file that is not valid JSON', async () => {
    vi.mocked(readFile).mockResolvedValue('{ "a": ');

    await translationCommand.parseAsync(['diff', 'en', '-p', 'broken.json'], { from: 'user' });

    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/^Failed to diff translations: broken\.json is not valid JSON: /));
    expect(process.exit).toHaveBeenCalledWith(2);
  });

  it('names a missing file', async () => {
    vi.mocked(readFile).mockRejectedValue(Object.assign(new Error('ENOENT'), { code: 'ENOENT', path: 'gone.json' }));

    await translationCommand.parseAsync(['diff', 'en', '-p', 'gone.json'], { from: 'user' });

    expect(console.error).toHaveBeenCalledWith('Failed to diff translations: File not found: gone.json');
    expect(process.exit).toHaveBeenCalledWith(2);
  });

  it('exits 2 when fetching remote translations fails', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ 'nav.home': 'Home' }));
    getTranslationValues.mockRejectedValue(new Error('network down'));

    await translationCommand.parseAsync(['diff', 'en', '-p', 'translations.json'], { from: 'user' });

    expect(console.error).toHaveBeenCalledWith('Failed to diff translations: network down');
    expect(process.exit).toHaveBeenCalledWith(2);
    expect(process.exit).not.toHaveBeenCalledWith(1);
  });

  it('groups output by status and omits unchanged keys by default', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ 'new.key': 'New', 'changed.key': 'Changed', 'same.key': 'Same' }));
    getTranslationValues.mockResolvedValue({ 'changed.key': 'Old', 'same.key': 'Same', 'stale.key': 'Stale' });

    await translationCommand.parseAsync(['diff', 'en', '-p', 'translations.json'], { from: 'user' });

    const logs = vi.mocked(console.log).mock.calls.map(call => call.join(' '));
    expect(logs.some(line => line.includes('Only in file (1)'))).toBe(true);
    expect(logs.some(line => line.includes('new.key'))).toBe(true);
    expect(logs.some(line => line.includes('Different (1)'))).toBe(true);
    expect(logs.some(line => line.includes('changed.key'))).toBe(true);
    expect(logs.some(line => line.includes('Only in Localess (1)'))).toBe(true);
    expect(logs.some(line => line.includes('stale.key'))).toBe(true);
    expect(logs.some(line => line.includes('Unchanged'))).toBe(false);
    expect(logs.some(line => line.includes('same.key'))).toBe(false);
    expect(logs.some(line => line.includes('1 unchanged (use --all to show)'))).toBe(true);
  });

  it('also prints unchanged keys with --all', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ 'same.key': 'Same' }));
    getTranslationValues.mockResolvedValue({ 'same.key': 'Same' });

    await translationCommand.parseAsync(['diff', 'en', '-p', 'translations.json', '--all'], { from: 'user' });

    const logs = vi.mocked(console.log).mock.calls.map(call => call.join(' '));
    expect(logs.some(line => line.includes('Unchanged (1)'))).toBe(true);
    expect(logs.some(line => line.includes('same.key'))).toBe(true);
  });

  it('compares against the stored values, without reading the space', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ 'nav.home': 'Startseite' }));
    getTranslationValues.mockResolvedValue({ 'nav.home': 'Startseite' });

    await translationCommand.parseAsync(['diff', 'de', '-p', 'de.json'], { from: 'user' });

    expect(getTranslationValues).toHaveBeenCalledWith('de');
    expect(getSpace).not.toHaveBeenCalled();
    expect(process.exit).not.toHaveBeenCalledWith(1);
  });

  // Stored values leave a German gap empty (the CDN file would fill it with English), so a key only
  // translated locally is "Only in file", not "Different" against fallback text.
  it('reports a key untranslated in Localess as only in file', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ 'nav.home': 'Startseite' }));
    getTranslationValues.mockResolvedValue({});

    await translationCommand.parseAsync(['diff', 'de', '-p', 'de.json'], { from: 'user' });

    const logs = vi.mocked(console.log).mock.calls.map(call => call.join(' '));
    expect(logs.some(line => line.includes('Only in file (1)'))).toBe(true);
    expect(logs.some(line => line.includes('Different'))).toBe(false);
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('flattens a nested file before comparing', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ nav: { home: 'Startseite' } }));
    getTranslationValues.mockResolvedValue({ 'nav.home': 'Startseite' });

    await translationCommand.parseAsync(['diff', 'de', '-p', 'de.json', '-f', 'nested'], { from: 'user' });

    expect(process.exit).not.toHaveBeenCalledWith(1);
  });

  it('labels sections from neither side’s point of view', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ 'only.file': 'A', both: 'local' }));
    getTranslationValues.mockResolvedValue({ both: 'remote', 'only.localess': 'B' });

    await translationCommand.parseAsync(['diff', 'en', '-p', 'en.json'], { from: 'user' });

    const logs = vi.mocked(console.log).mock.calls.map(call => call.join(' '));
    expect(logs.some(line => line.includes('Only in file (1)'))).toBe(true);
    expect(logs.some(line => line.includes('Different (1)'))).toBe(true);
    expect(logs.some(line => line.includes('Only in Localess (1)'))).toBe(true);
  });

  it('exits 2 on an API error, leaving the explanation to the client error box', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({}));
    const { LocalessApiError } = await import('../../../models');
    getTranslationValues.mockRejectedValue(new LocalessApiError(400, 'Bad Request', 'url', undefined, 'hint'));

    await translationCommand.parseAsync(['diff', 'de', '-p', 'de.json'], { from: 'user' });

    expect(console.error).not.toHaveBeenCalled();
    expect(process.exit).toHaveBeenCalledWith(2);
  });

  it('exits 2 when the locale argument is missing', async () => {
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    vi.mocked(process.exit).mockImplementation((() => {
      throw new Error('exit');
    }) as never);

    await expect(translationCommand.parseAsync(['diff', '-p', 'de.json'], { from: 'user' })).rejects.toThrow('exit');

    expect(process.exit).toHaveBeenCalledWith(2);
  });
});
