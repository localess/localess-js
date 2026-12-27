import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { localessClient } from './client.js';

const options = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'prv_secrettoken' };

describe('localessClient', () => {
  beforeEach(() => {
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('localess.config.printed')];
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('returns a client for the space', () => {
    const client = localessClient(options);

    expect(client.getContentBySlug).toBeTypeOf('function');
    expect(client.assetLink({ kind: 'asset', uri: 'logo' })).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/logo');
  });

  it("prints the client's configuration in development, with the token's type only", () => {
    vi.stubEnv('NODE_ENV', 'development');
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);

    localessClient(options);

    const printed = [...log.mock.calls, ...info.mock.calls].flat().join('\n');
    expect(printed).toContain('@localess/astro');
    expect(printed).toMatch(/ Token +Preview, can read drafts/);
    expect(printed).not.toContain('secrettoken');
    expect(printed).not.toContain('Components');
  });

  it('throws for a token that cannot work, and for drafts with a Public token', () => {
    expect(() => localessClient({ ...options, token: 'mgt_managementtoken' })).toThrow(/Management token/);
    expect(() => localessClient({ ...options, token: 'pub_publictoken', version: 'draft' })).toThrow(/needs a Preview token/);
  });
});
