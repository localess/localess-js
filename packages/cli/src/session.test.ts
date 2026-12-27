import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('node:fs/promises', async () => {
  const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises');
  return {
    ...actual,
    access: vi.fn(),
    readFile: vi.fn(),
  };
});

vi.mock('./file', async () => {
  const actual = await vi.importActual<typeof import('./file')>('./file');
  return {
    ...actual,
    writeFile: vi.fn(),
    ensureGitignore: vi.fn(),
  };
});

import { access, readFile } from 'node:fs/promises';

import { ensureGitignore, writeFile } from './file';
import { clearSession, getSession, managementTokenWarning, persistSession } from './session';
import { setVerbose } from './verbose';

describe('getSession', () => {
  beforeEach(() => {
    delete process.env.LOCALESS_TOKEN;
    delete process.env.LOCALESS_SPACE;
    delete process.env.LOCALESS_ORIGIN;
    vi.clearAllMocks();
  });

  it('returns isLoggedIn true using environment variables', async () => {
    process.env.LOCALESS_ORIGIN = 'https://cms.example.com';
    process.env.LOCALESS_SPACE = 'space-1';
    process.env.LOCALESS_TOKEN = 'token-123';

    const session = await getSession();

    expect(session).toEqual({
      isLoggedIn: true,
      origin: 'https://cms.example.com',
      space: 'space-1',
      token: 'token-123',
      method: 'env',
    });
    expect(access).not.toHaveBeenCalled();
  });

  it('warns when the configured token is not a Management token, and not when it is', async () => {
    process.env.LOCALESS_ORIGIN = 'https://cms.example.com';
    process.env.LOCALESS_SPACE = 'space-1';
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // The warning is printed once per process, so this test needs a fresh one.
    vi.resetModules();
    const fresh = await import('./session');

    process.env.LOCALESS_TOKEN = 'mgt_cli-token';
    await fresh.getSession();
    expect(warnSpy).not.toHaveBeenCalled();

    process.env.LOCALESS_TOKEN = 'flXVeAzOYCarsy3pYZt8';
    await fresh.getSession();
    await fresh.getSession();
    expect(warnSpy.mock.calls).toEqual([[expect.stringContaining('LOCALESS_TOKEN')]]);
    warnSpy.mockRestore();
  });

  it('says where the credentials come from in verbose mode only, and once', async () => {
    process.env.LOCALESS_ORIGIN = 'https://cms.example.com';
    process.env.LOCALESS_SPACE = 'space-verbose';
    process.env.LOCALESS_TOKEN = 'mgt_secret';
    const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    setVerbose(true);

    await getSession();
    await getSession();

    setVerbose(false);
    const lines = errorSpy.mock.calls.map(call => String(call[0]));
    expect(lines).toEqual([expect.stringContaining('credentials: environment variables (space space-verbose on https://cms.example.com)')]);
    expect(debugSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('returns isLoggedIn false when no env vars and no credentials file exists', async () => {
    vi.mocked(access).mockRejectedValue(new Error('ENOENT'));

    const session = await getSession();

    expect(session).toEqual({ isLoggedIn: false });
  });

  it('reads credentials from the file system when env vars are absent', async () => {
    vi.mocked(access).mockResolvedValue(undefined);
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ origin: 'https://cms.example.com', space: 'space-1', token: 'token-123' }));

    const session = await getSession();

    expect(session).toEqual({
      isLoggedIn: true,
      origin: 'https://cms.example.com',
      space: 'space-1',
      token: 'token-123',
      method: 'file',
    });
  });

  it('returns isLoggedIn false when the credentials file is an empty object', async () => {
    vi.mocked(access).mockResolvedValue(undefined);
    vi.mocked(readFile).mockResolvedValue('{}');

    const session = await getSession();

    expect(session).toEqual({ isLoggedIn: false });
  });

  it('returns isLoggedIn false when the credentials file is missing required fields', async () => {
    vi.mocked(access).mockResolvedValue(undefined);
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ origin: 'https://cms.example.com' }));

    const session = await getSession();

    expect(session).toEqual({ isLoggedIn: false });
  });
});

describe('persistSession', () => {
  beforeEach(() => vi.clearAllMocks());

  it('writes credentials and ensures gitignore when all fields are present', async () => {
    await persistSession({ origin: 'https://cms.example.com', space: 'space-1', token: 'token-123' });

    expect(writeFile).toHaveBeenCalledWith(
      expect.stringContaining('credentials.json'),
      JSON.stringify({ origin: 'https://cms.example.com', space: 'space-1', token: 'token-123' }, null, 2),
      { mode: 0o600 }
    );
    expect(ensureGitignore).toHaveBeenCalledWith(process.cwd(), '.localess');
  });

  it('says .gitignore was changed only when it was', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const data = { origin: 'https://cms.example.com', space: 'space-1', token: 'token-123' };

    vi.mocked(ensureGitignore).mockResolvedValueOnce(false);
    await persistSession(data);
    expect(logSpy.mock.calls.flat()).toEqual(['Credentials saved to .localess/credentials.json.']);

    vi.mocked(ensureGitignore).mockResolvedValueOnce(true);
    await persistSession(data);
    expect(logSpy.mock.calls.flat().at(-1)).toBe('Added .localess to .gitignore, so the credentials are not committed.');
    logSpy.mockRestore();
  });

  it('throws when required fields are missing', async () => {
    await expect(persistSession({ origin: '', space: 'space-1', token: 'token-123' })).rejects.toThrow(
      'Cannot persist session: missing required fields.'
    );
    expect(writeFile).not.toHaveBeenCalled();
  });
});

describe('clearSession', () => {
  beforeEach(() => vi.clearAllMocks());

  it('writes an empty object to the credentials file when it exists', async () => {
    vi.mocked(access).mockResolvedValue(undefined);

    await clearSession();

    expect(writeFile).toHaveBeenCalledWith(expect.stringContaining('credentials.json'), '{}', { mode: 0o600 });
  });

  it('throws when the credentials file does not exist', async () => {
    vi.mocked(access).mockRejectedValue(new Error('ENOENT'));

    await expect(clearSession()).rejects.toThrow('File not found: .localess/credentials.json');
    expect(writeFile).not.toHaveBeenCalled();
  });
});

describe('managementTokenWarning', () => {
  it('accepts a Management token and explains any other value', () => {
    expect(managementTokenWarning('mgt_abc')).toBeUndefined();
    for (const token of ['pub_abc', 'prv_abc', 'flXVeAzOYCarsy3pYZt8']) {
      expect(managementTokenWarning(token)).toContain('Settings → Access Tokens');
    }
  });
});
