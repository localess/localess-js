import { beforeEach, describe, expect, it, vi } from 'vitest';

// Prevent session.ts from touching the real credentials file on disk.
vi.mock('node:fs/promises', async () => {
  const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises');
  return {
    ...actual,
    access: vi.fn(),
    readFile: vi.fn(),
  };
});

// Prevent session.ts (via persistSession) from writing credentials.json / .gitignore for real.
vi.mock('../../file', async () => {
  const actual = await vi.importActual<typeof import('../../file')>('../../file');
  return {
    ...actual,
    writeFile: vi.fn(),
    ensureGitignore: vi.fn(),
  };
});

// Prevent any real network call to a Localess instance.
vi.mock('../../client', () => ({
  localessCliClient: vi.fn(),
}));

vi.mock('@inquirer/prompts', () => ({
  input: vi.fn(),
  password: vi.fn(),
}));

import { access } from 'node:fs/promises';

import { password } from '@inquirer/prompts';

import { localessCliClient } from '../../client';
import { ensureGitignore, writeFile } from '../../file';
import { loginCommand } from './index';

describe('login command', () => {
  beforeEach(() => {
    delete process.env.LOCALESS_TOKEN;
    delete process.env.LOCALESS_ORIGIN;
    delete process.env.LOCALESS_SPACE;
    vi.clearAllMocks();
    // Simulate no credentials file present yet, so getSession() falls through to isLoggedIn: false.
    vi.mocked(access).mockRejectedValue(new Error('ENOENT'));
  });

  it('short-circuits without contacting the network when already logged in via environment variables', async () => {
    process.env.LOCALESS_ORIGIN = 'https://demo.localess.org/';
    process.env.LOCALESS_SPACE = 'dummy-space-id';
    process.env.LOCALESS_TOKEN = 'dummy-token';
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    await loginCommand.parseAsync([], { from: 'user' });

    expect(logSpy).toHaveBeenCalledWith(
      'Already logged in to space dummy-space-id on https://demo.localess.org/ (credentials from environment variables).'
    );
    expect(localessCliClient).not.toHaveBeenCalled();
    expect(writeFile).not.toHaveBeenCalled();
  });

  it('refuses other credentials while logged in, instead of ignoring them', async () => {
    process.env.LOCALESS_ORIGIN = 'https://demo.localess.org/';
    process.env.LOCALESS_SPACE = 'space-1';
    process.env.LOCALESS_TOKEN = 'mgt_one';
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });

    await expect(loginCommand.parseAsync(['-s', 'space-2'], { from: 'user' })).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Not logged in with the given credentials'));
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('accepts the credentials already in use, so a script can repeat its login', async () => {
    process.env.LOCALESS_ORIGIN = 'https://demo.localess.org/';
    process.env.LOCALESS_SPACE = 'space-1';
    process.env.LOCALESS_TOKEN = 'mgt_one';
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });
    exitSpy.mockClear();

    await loginCommand.parseAsync(['-o', 'https://demo.localess.org', '-s', 'space-1', '-t', 'mgt_one'], { from: 'user' });

    expect(exitSpy).not.toHaveBeenCalled();
  });

  it('logs in with CLI options, calling the mocked client and persisting the session via mocked file writes', async () => {
    const getSpace = vi.fn().mockResolvedValue({ id: 'MmaT4DL0kJ6nXIILUcQF', name: 'Demo Space' });
    vi.mocked(localessCliClient).mockReturnValue({ getSpace } as unknown as ReturnType<typeof localessCliClient>);

    await loginCommand.parseAsync(
      ['--origin', 'https://demo.localess.org', '--space', 'MmaT4DL0kJ6nXIILUcQF', '--token', 'flXVeAzOYCarsy3pYZt8'],
      { from: 'user' }
    );

    expect(localessCliClient).toHaveBeenCalledWith({
      origin: 'https://demo.localess.org',
      spaceId: 'MmaT4DL0kJ6nXIILUcQF',
      token: 'flXVeAzOYCarsy3pYZt8',
    });
    expect(getSpace).toHaveBeenCalled();
    expect(writeFile).toHaveBeenCalledWith(
      expect.stringContaining('credentials.json'),
      JSON.stringify({ origin: 'https://demo.localess.org', space: 'MmaT4DL0kJ6nXIILUcQF', token: 'flXVeAzOYCarsy3pYZt8' }, null, 2),
      { mode: 0o600 }
    );
    expect(ensureGitignore).toHaveBeenCalledWith(process.cwd(), '.localess');
  });

  it('asks for the token masked, without a key that shows it on the screen', async () => {
    const getSpace = vi.fn().mockResolvedValue({ id: 'space-1', name: 'Demo Space' });
    vi.mocked(localessCliClient).mockReturnValue({ getSpace } as unknown as ReturnType<typeof localessCliClient>);
    vi.mocked(password).mockResolvedValue('mgt_cli-token');

    await loginCommand.parseAsync(['--origin', 'https://demo.localess.org', '--space', 'space-1'], { from: 'user' });

    expect(password).toHaveBeenCalledWith(expect.objectContaining({ mask: true, toggleMask: false }));
    expect(localessCliClient).toHaveBeenCalledWith(expect.objectContaining({ token: 'mgt_cli-token' }));
  });

  it('warns when the token is not a Management token, and still asks the server', async () => {
    const getSpace = vi.fn().mockResolvedValue({ id: 'space-1', name: 'Demo Space' });
    vi.mocked(localessCliClient).mockReturnValue({ getSpace } as unknown as ReturnType<typeof localessCliClient>);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await loginCommand.parseAsync(['--origin', 'https://demo.localess.org', '--space', 'space-1', '--token', 'pub_website-token'], {
      from: 'user',
    });

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Management token (mgt_…)'));
    expect(getSpace).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('does not warn for a Management token', async () => {
    const getSpace = vi.fn().mockResolvedValue({ id: 'space-1', name: 'Demo Space' });
    vi.mocked(localessCliClient).mockReturnValue({ getSpace } as unknown as ReturnType<typeof localessCliClient>);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await loginCommand.parseAsync(['--origin', 'https://demo.localess.org', '--space', 'space-1', '--token', 'mgt_cli-token'], {
      from: 'user',
    });

    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('exits with code 1 and does not persist credentials when the mocked client call fails', async () => {
    const getSpace = vi.fn().mockRejectedValue(new Error('network error'));
    vi.mocked(localessCliClient).mockReturnValue({ getSpace } as unknown as ReturnType<typeof localessCliClient>);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });

    await expect(
      loginCommand.parseAsync(['--origin', 'https://demo.localess.org', '--space', 'space-1', '--token', 'token-123'], {
        from: 'user',
      })
    ).rejects.toThrow('exit');

    expect(errorSpy).toHaveBeenCalledWith('Login failed: network error');
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(writeFile).not.toHaveBeenCalled();
    expect(ensureGitignore).not.toHaveBeenCalled();
  });
});
