import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { networkReason, request } from './http';
import { setVerbose } from './verbose';

const URL = 'https://cms.example.com/api/management/v1/spaces/demo';
const lines = () => vi.mocked(console.error).mock.calls.map(call => String(call[0]));

describe('request', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setVerbose(true);
  });
  afterEach(() => {
    setVerbose(false);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('logs the request before it is sent, so a hanging connection is visible', () => {
    vi.mocked(fetch).mockReturnValue(new Promise(() => undefined));
    void request(URL);
    expect(lines()).toEqual([expect.stringContaining(`→ GET ${URL}`)]);
  });

  it('logs the method and what is sent, then the status and the time it took', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('{}', { status: 201 }));
    await request(URL, { method: 'POST' }, '2 keys');
    expect(lines()[0]).toContain(`→ POST ${URL} (2 keys)`);
    expect(lines()[1]).toMatch(/← 201 POST https:\/\/cms\.example\.com\/api\/management\/v1\/spaces\/demo \(\d+ ms\)/);
  });

  it('logs why a connection failed, and still throws', async () => {
    const failure = new TypeError('fetch failed', { cause: Object.assign(new Error(''), { code: 'ECONNREFUSED' }) });
    vi.mocked(fetch).mockRejectedValue(failure);
    await expect(request(URL)).rejects.toBe(failure);
    expect(lines()[1]).toContain(`✗ GET ${URL}`);
    expect(lines()[1]).toContain('connection refused (ECONNREFUSED)');
  });

  it('never logs the headers, which hold the token', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('{}'));
    await request(URL, { headers: { Authorization: 'Bearer mgt_secret' } });
    expect(lines().join('\n')).not.toContain('mgt_secret');
  });
});

describe('networkReason', () => {
  const failed = (code: string) => new TypeError('fetch failed', { cause: Object.assign(new Error('low level'), { code }) });

  it('names common causes in words and keeps the code', () => {
    expect(networkReason(failed('ENOTFOUND'))).toBe('host not found (ENOTFOUND)');
    expect(networkReason(failed('UND_ERR_CONNECT_TIMEOUT'))).toBe('timed out (UND_ERR_CONNECT_TIMEOUT)');
  });

  it('falls back to the message of the cause, then of the error', () => {
    expect(networkReason(failed('CERT_HAS_EXPIRED'))).toBe('low level (CERT_HAS_EXPIRED)');
    expect(networkReason(new Error('network down'))).toBe('network down');
  });
});
