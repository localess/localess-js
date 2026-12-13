import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../client', () => ({
  localessCliClient: vi.fn(),
}));
vi.mock('../../../file', () => ({
  writeFile: vi.fn(),
}));
vi.mock('../../../session', () => ({
  getSession: vi.fn(),
}));

import { localessCliClient } from '../../../client';
import { writeFile } from '../../../file';
import { LocalessApiError } from '../../../models';
import { getSession } from '../../../session';
import { translationPullCommand } from './index';

describe('translationPullCommand', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects an invalid --format value without checking the session', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });

    await expect(
      translationPullCommand.parseAsync(['en', '-p', 'translations.json', '-f', 'not-a-real-format'], { from: 'user' })
    ).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith('Invalid format provided. Possible values are :', expect.any(Array));
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(getSession).not.toHaveBeenCalled();
  });

  it('logs an error and exits with code 1 when not logged in', async () => {
    vi.mocked(getSession).mockResolvedValue({ isLoggedIn: false });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });

    await expect(translationPullCommand.parseAsync(['en', '-p', 'translations.json'], { from: 'user' })).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith('Not logged in');
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(localessCliClient).not.toHaveBeenCalled();
  });

  it('exits with code 1 when the client fails to fetch translations', async () => {
    vi.mocked(getSession).mockResolvedValue({
      isLoggedIn: true,
      origin: 'https://cms.example.com',
      space: 'space-1',
      token: 'token-123',
    });
    const getTranslationValues = vi.fn().mockRejectedValue(new Error('network down'));
    vi.mocked(localessCliClient).mockReturnValue({ getTranslationValues } as unknown as ReturnType<typeof localessCliClient>);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });

    await expect(translationPullCommand.parseAsync(['en', '-p', 'translations.json'], { from: 'user' })).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith('Failed to pull translations from Localess:', expect.any(Error));
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(writeFile).not.toHaveBeenCalled();
  });

  it('pulls translations and writes them flat by default', async () => {
    vi.mocked(getSession).mockResolvedValue({
      isLoggedIn: true,
      origin: 'https://cms.example.com',
      space: 'space-1',
      token: 'token-123',
    });
    const getTranslationValues = vi.fn().mockResolvedValue({ 'nav.home': 'Home', 'nav.about': 'About' });
    vi.mocked(localessCliClient).mockReturnValue({ getTranslationValues } as unknown as ReturnType<typeof localessCliClient>);

    await translationPullCommand.parseAsync(['en', '-p', 'translations.json'], { from: 'user' });

    expect(localessCliClient).toHaveBeenCalledWith({ origin: 'https://cms.example.com', spaceId: 'space-1', token: 'token-123' });
    expect(getTranslationValues).toHaveBeenCalledWith('en');
    expect(writeFile).toHaveBeenCalledWith('translations.json', JSON.stringify({ 'nav.about': 'About', 'nav.home': 'Home' }, null, 2));
  });

  it('nests the translations before writing when format is nested', async () => {
    vi.mocked(getSession).mockResolvedValue({
      isLoggedIn: true,
      origin: 'https://cms.example.com',
      space: 'space-1',
      token: 'token-123',
    });
    const getTranslationValues = vi.fn().mockResolvedValue({ 'nav.home': 'Home' });
    vi.mocked(localessCliClient).mockReturnValue({ getTranslationValues } as unknown as ReturnType<typeof localessCliClient>);

    await translationPullCommand.parseAsync(['en', '-p', 'translations.json', '-f', 'nested'], { from: 'user' });

    expect(writeFile).toHaveBeenCalledWith('translations.json', JSON.stringify({ nav: { home: 'Home' } }, null, 2));
  });

  it('passes debug: true to the client when --verbose is provided', async () => {
    vi.mocked(getSession).mockResolvedValue({
      isLoggedIn: true,
      origin: 'https://cms.example.com',
      space: 'space-1',
      token: 'token-123',
    });
    const getTranslationValues = vi.fn().mockResolvedValue({});
    vi.mocked(localessCliClient).mockReturnValue({ getTranslationValues } as unknown as ReturnType<typeof localessCliClient>);

    await translationPullCommand.parseAsync(['en', '-p', 'translations.json', '--verbose'], { from: 'user' });

    expect(localessCliClient).toHaveBeenCalledWith({
      origin: 'https://cms.example.com',
      spaceId: 'space-1',
      token: 'token-123',
      debug: true,
    });
  });

  it('exits 1 on an API error, leaving the explanation to the client error box', async () => {
    vi.mocked(getSession).mockResolvedValue({
      isLoggedIn: true,
      origin: 'https://cms.example.com',
      space: 'space-1',
      token: 'token-123',
    });
    const badLocale = new LocalessApiError(400, 'Bad Request', 'url', undefined, 'hint');
    vi.mocked(localessCliClient).mockReturnValue({
      getTranslationValues: vi.fn().mockRejectedValue(badLocale),
    } as unknown as ReturnType<typeof localessCliClient>);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });

    await expect(translationPullCommand.parseAsync(['dee', '-p', 'de.json'], { from: 'user' })).rejects.toThrow('exit');

    expect(errorSpy).not.toHaveBeenCalled();
    expect(writeFile).not.toHaveBeenCalled();
  });

  it.each(['--raw', '--draft'])('no longer knows %s: it always pulls the stored values', async option => {
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });

    await expect(translationPullCommand.parseAsync(['de', '-p', 'de.json', option], { from: 'user' })).rejects.toThrow('exit');

    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(getSession).not.toHaveBeenCalled();
  });

  it('writes a nested file keeping child keys, and warns about dropped parent values', async () => {
    vi.mocked(getSession).mockResolvedValue({ isLoggedIn: true, origin: 'https://cms.example.com', space: 'space-1', token: 'token-123' });
    const getTranslationValues = vi.fn().mockResolvedValue({ button: 'Button', 'button.save': 'Save' });
    vi.mocked(localessCliClient).mockReturnValue({ getTranslationValues } as unknown as ReturnType<typeof localessCliClient>);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await translationPullCommand.parseAsync(['en', '-p', 'en.json', '-f', 'nested'], { from: 'user' });

    expect(writeFile).toHaveBeenCalledWith('en.json', JSON.stringify({ button: { save: 'Save' } }, null, 2));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('button'));
  });
});
