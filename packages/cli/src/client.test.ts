import { stripVTControlCharacters } from 'node:util';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { detailLines, localessCliClient } from './client';
import { LocalessApiError } from './models';
import { setRunningCommand } from './platform-version';

function jsonResponse(body: unknown, init?: { status?: number; ok?: boolean; headers?: Record<string, string> }): Response {
  return {
    ok: init?.ok ?? true,
    status: init?.status ?? 200,
    headers: new Headers(init?.headers),
    json: () => Promise.resolve(body),
  } as unknown as Response;
}

describe('localessCliClient', () => {
  const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'mgt_token-123', retryDelay: 0 };
  const base = 'https://cms.example.com/api/management/v1/spaces/space-1';
  const bearer = expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer mgt_token-123' }) });

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('normalizes a trailing slash off the origin when building request URLs', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ id: 'space-1', name: 'Demo' })));
    const client = localessCliClient({ ...baseOptions, origin: 'https://cms.example.com/' });

    await client.getSpace();

    expect(fetch).toHaveBeenCalledWith(base, expect.objectContaining({ method: 'GET' }));
  });

  it('sends the token as Authorization: Bearer on every request, and never in a URL', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({})));
    const client = localessCliClient(baseOptions);

    await client.getSpace();
    await client.getSchemas().catch(() => undefined);
    await client.getTranslationKeys();
    await client.getTranslationValues('en');
    await client.createTranslationKeys('en', {});
    await client.updateTranslationValues('en', {});
    await client.deleteTranslationKeys(['nav.home']);
    await client.pushSchemas([]);

    expect(fetch).toHaveBeenCalledTimes(8);
    for (const [url, init] of vi.mocked(fetch).mock.calls) {
      expect(String(url)).not.toContain('token');
      expect(String(url).startsWith(base)).toBe(true);
      expect((init as RequestInit).headers).toMatchObject({ Authorization: 'Bearer mgt_token-123' });
      expect((init as RequestInit).headers).not.toHaveProperty('X-API-KEY');
    }
  });

  it('getTranslationKeys reads every key of the space', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(['a.one', 'nav.home'])));
    const client = localessCliClient(baseOptions);

    await expect(client.getTranslationKeys()).resolves.toEqual(['a.one', 'nav.home']);
    expect(fetch).toHaveBeenCalledWith(`${base}/translations/keys`, bearer);
  });

  it('getTranslationValues requests the stored values for the locale and returns them', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ 'nav.home': 'Startseite' })));
    const client = localessCliClient(baseOptions);

    await expect(client.getTranslationValues('de')).resolves.toEqual({ 'nav.home': 'Startseite' });
    expect(fetch).toHaveBeenCalledWith(`${base}/translations/de`, bearer);
  });

  it('getSpace returns the parsed space on success', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ id: 'space-1', name: 'Demo Space' })));
    const client = localessCliClient(baseOptions);

    const space = await client.getSpace();

    expect(space).toEqual({ id: 'space-1', name: 'Demo Space' });
  });

  it('getSpace throws when all retries are exhausted', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.reject(new Error('network down')));
    const client = localessCliClient({ ...baseOptions, retryCount: 1 });

    await expect(client.getSpace()).rejects.toThrow('network down');
    expect(fetch).toHaveBeenCalledTimes(2); // initial attempt + 1 retry
  });

  it('getSchemas retries on a 5xx response and succeeds once the server recovers', async () => {
    vi.mocked(fetch)
      .mockImplementationOnce(() => Promise.resolve(jsonResponse({}, { ok: false, status: 503 })))
      .mockImplementationOnce(() => Promise.resolve(jsonResponse([{ id: 'Button', type: 'node' }])));
    const client = localessCliClient({ ...baseOptions, retryCount: 2 });

    const schemas = await client.getSchemas();

    expect(schemas).toEqual([{ id: 'Button', type: 'node' }]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('getSchemas answers the schemas as Localess sends them', async () => {
    const schemas = [{ id: 'Button', type: 'node', fields: [] }];
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(schemas)));

    expect(await localessCliClient(baseOptions).getSchemas()).toEqual(schemas);
  });

  it('getSchemas throws when the server keeps returning 5xx', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({}, { ok: false, status: 500 })));
    const client = localessCliClient({ ...baseOptions, retryCount: 1 });

    // A LocalessApiError, so the command shows the same error box as for a 4xx.
    await expect(client.getSchemas()).rejects.toMatchObject({ name: 'LocalessApiError', status: 500 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('getSpace throws a LocalessApiError naming the Management token and the tokens settings URL on a 401 response', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ message: 'Unauthorized' }, { ok: false, status: 401 })));
    const client = localessCliClient(baseOptions);

    await expect(client.getSpace()).rejects.toThrow(LocalessApiError);
    await expect(client.getSpace()).rejects.toMatchObject({
      status: 401,
      hint: expect.stringMatching(/Management token \(mgt_…\).*https:\/\/cms\.example\.com\/features\/spaces\/space-1\/settings\/tokens/),
    });
  });

  it('explains a 404 without a version as an origin that has no Management API, such as Localess 4', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ message: 'Not Found' }, { ok: false, status: 404 })));

    await expect(localessCliClient(baseOptions).getSpace({ silent: true })).rejects.toMatchObject({
      status: 404,
      hint: expect.stringMatching(/needs Localess 5\.0\.0 or later.*@localess\/cli@4/),
    });
  });

  it.each(['getPushLosses', 'getLeftOut', 'getDeprecations'] as const)(
    'explains a 404 of %s without a version as a Localess before 5.4.0, whose version a proxy took off',
    async method => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ message: 'Not Found' }, { ok: false, status: 404 })));

      await expect(localessCliClient(baseOptions)[method]([])).rejects.toMatchObject({
        status: 404,
        hint: expect.stringMatching(/^This needs Localess 5\.4\.0 or later.*Update Localess/),
      });
    }
  );

  it("repeats the reason of a Localess's own 404", async () => {
    const headers = { 'x-localess-version': '5.0.0' };
    const answers = [{ message: 'Not Found' }, { message: 'Space is gone' }];
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(answers.shift(), { ok: false, status: 404, headers })));
    const client = localessCliClient(baseOptions);

    await expect(client.getSpace({ silent: true })).rejects.toMatchObject({ hint: 'Not found. Check the space ID.' });
    await expect(client.getSpace({ silent: true })).rejects.toMatchObject({ hint: 'API responded with: "Space is gone".' });
  });

  it('refuses the answer of a Localess older than the running command needs, a refusal included', async () => {
    const headers = { 'x-localess-version': '4.9.0' };
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse([], { headers }))
      .mockResolvedValueOnce(jsonResponse({}, { ok: false, status: 404, headers }));
    const client = localessCliClient(baseOptions);
    setRunningCommand('schema pull');
    try {
      await expect(client.getSchemas()).rejects.toThrow(
        '"npx @localess/cli schema pull" needs Localess 5.4.0 or later, and this one is 4.9.0.'
      );
      await expect(client.getSchemas()).rejects.toThrow('needs Localess 5.4.0 or later');
    } finally {
      setRunningCommand('');
    }
  });

  it('explains a 426 with the command that updates the CLI, without its details as JSON or a retry', async () => {
    const body = { message: 'Too old', status: 'FAILED_PRECONDITION', details: { agent: 'Localess-CLI-Client', minimumVersion: '99.0.0' } };
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(body, { ok: false, status: 426 })));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(localessCliClient(baseOptions).pushSchemas([])).rejects.toMatchObject({
      status: 426,
      hint: expect.stringMatching(/needs @localess\/cli 99\.0\.0 or later\..*npm install --save-dev @localess\/cli@99$/),
    });
    expect(String(errorSpy.mock.calls[0][0])).not.toContain('Details');
    expect(fetch).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });

  it('answers a 503 with Retry-After (a space being imported) at once, without retrying', async () => {
    vi.mocked(fetch).mockImplementation(() =>
      Promise.resolve(
        jsonResponse(
          { message: 'This space is being imported', status: 'UNAVAILABLE' },
          { ok: false, status: 503, headers: { 'retry-after': '60' } }
        )
      )
    );
    const client = localessCliClient({ ...baseOptions, retryCount: 3 });

    await expect(client.getSchemas()).rejects.toMatchObject({
      status: 503,
      hint: 'This space is being imported. Try again later.',
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not blame an import for a 503 without Retry-After, as from a proxy', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({}, { ok: false, status: 503 })));
    const client = localessCliClient({ ...baseOptions, retryCount: 0 });

    await expect(client.getSchemas()).rejects.toMatchObject({ status: 503, hint: expect.not.stringContaining('import') });
  });

  it('throws a LocalessApiError on a 4xx response without retrying', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ message: 'not found' }, { ok: false, status: 404 })));
    const client = localessCliClient({ ...baseOptions, retryCount: 3 });

    await expect(client.getSchemas()).rejects.toThrow(LocalessApiError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('explains a 403 as a proxy or a firewall: Localess itself never answers one', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ message: 'Forbidden' }, { ok: false, status: 403 })));
    const client = localessCliClient(baseOptions);

    await expect(client.getSchemas()).rejects.toThrow(LocalessApiError);
    await expect(client.getSchemas()).rejects.toMatchObject({
      status: 403,
      hint: expect.stringContaining('a proxy or a firewall, refused the request'),
    });
  });

  it.each([
    [
      'createTranslationKeys',
      (c: ReturnType<typeof localessCliClient>) => c.createTranslationKeys('en', { 'nav.home': 'Home' }),
      '/translations/en/create',
      { values: { 'nav.home': 'Home' } },
    ],
    [
      'updateTranslationValues',
      (c: ReturnType<typeof localessCliClient>) => c.updateTranslationValues('en', { 'nav.home': 'Home' }),
      '/translations/en/update',
      { values: { 'nav.home': 'Home' } },
    ],
    [
      'deleteTranslationKeys',
      (c: ReturnType<typeof localessCliClient>) => c.deleteTranslationKeys(['nav.home']),
      '/translations/delete',
      { keys: ['nav.home'] },
    ],
  ])('%s sends a POST with the Bearer header and only the keys, no type or dry run', async (_, send, path, body) => {
    const answer = { message: '1 key created', keys: ['nav.home'], skipped: [] };
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(answer)));
    const client = localessCliClient(baseOptions);

    await expect(send(client)).resolves.toEqual(answer);
    expect(fetch).toHaveBeenCalledWith(
      `${base}${path}`,
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer mgt_token-123' }),
        body: JSON.stringify(body),
      })
    );
  });

  it('encodes the locale into its path segment', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ message: 'ok', keys: [], skipped: [] })));
    const client = localessCliClient(baseOptions);

    await client.createTranslationKeys('de/../x', {});
    await client.updateTranslationValues('de/../x', {});

    expect(fetch).toHaveBeenNthCalledWith(1, `${base}/translations/de%2F..%2Fx/create`, expect.anything());
    expect(fetch).toHaveBeenNthCalledWith(2, `${base}/translations/de%2F..%2Fx/update`, expect.anything());
  });

  it('a translation action throws when the request ultimately fails', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.reject(new Error('network down')));
    const client = localessCliClient({ ...baseOptions, retryCount: 0 });

    await expect(client.createTranslationKeys('en', {})).rejects.toThrow('network down');
  });

  it('pushSchemas sends a POST request with the Bearer header and body', async () => {
    const okResponse = {
      message: 'ok',
      counts: { created: 1, updated: 0, unchanged: 0 },
      ids: { created: ['Button'], updated: [] },
    };
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(okResponse)));
    const client = localessCliClient(baseOptions);

    const response = await client.pushSchemas([{ id: 'Button', type: 'node' }]);

    expect(response).toEqual(okResponse);
    expect(fetch).toHaveBeenCalledWith(
      `${base}/schemas`,
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer mgt_token-123' }),
        body: JSON.stringify({ schemas: [{ id: 'Button', type: 'node' }] }),
      })
    );
  });

  it('getPushLosses sends the push to the losses route', async () => {
    const losses = [{ id: 'Button', losses: [{ reason: 'field-removed', field: 'label', documents: { count: 0, first: [] } }] }];
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(losses)));

    expect(await localessCliClient(baseOptions).getPushLosses([{ id: 'Button', type: 'node' }])).toEqual(losses);
    expect(fetch).toHaveBeenCalledWith(
      `${base}/schemas/losses`,
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ schemas: [{ id: 'Button', type: 'node' }] }) })
    );
  });

  it('getPushLosses throws on a refusal', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ message: 'Bad request body' }, { ok: false, status: 400 })));

    await expect(localessCliClient(baseOptions).getPushLosses([])).rejects.toThrow(LocalessApiError);
  });

  it('getLeftOut asks what uses the schemas the push leaves out', async () => {
    const none = { count: 0, first: [] };
    const found = [{ id: 'Old', usage: { fields: [], contents: none, blocks: none } }];
    vi.mocked(fetch).mockImplementationOnce(() => Promise.resolve(jsonResponse(found)));
    expect(await localessCliClient(baseOptions).getLeftOut([{ id: 'Button', type: 'node' }])).toEqual(found);
    expect(fetch).toHaveBeenCalledWith(
      `${base}/schemas/left-out`,
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ schemas: [{ id: 'Button', type: 'node' }] }) })
    );
  });

  it('getDeprecations reads what still uses what is deprecated', async () => {
    const found = [{ schema: 'Page', usage: { documents: 3, fields: 0 }, fields: [], values: [] }];
    vi.mocked(fetch).mockImplementationOnce(() => Promise.resolve(jsonResponse(found)));
    expect(await localessCliClient(baseOptions).getDeprecations()).toEqual(found);
    expect(fetch).toHaveBeenCalledWith(`${base}/schemas/deprecated`, expect.objectContaining({ method: 'GET' }));
  });

  it('pushSchemas sends the accepted losses and the schemas to delete only when there are any', async () => {
    const answer = { message: 'ok', counts: { created: 0, updated: 0, unchanged: 0 }, ids: { created: [], updated: [] } };
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(answer)));
    const accepted = [{ id: 'Button', losses: [{ reason: 'value-removed' as const, value: 'red', documents: { count: 1, first: [] } }] }];

    await localessCliClient(baseOptions).pushSchemas([], []);
    await localessCliClient(baseOptions).pushSchemas([], accepted);
    await localessCliClient(baseOptions).pushSchemas([], [], ['Old']);

    expect(vi.mocked(fetch).mock.calls.map(([, init]) => JSON.parse(init?.body as string) as unknown)).toEqual([
      { schemas: [] },
      { schemas: [], acceptedLosses: accepted },
      { schemas: [], deleteUnused: ['Old'] },
    ]);
  });

  it('pushSchemas says to run it again when documents lose more than was accepted', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const details = {
      errors: ["Schema 'Button': field 'label' goes, with content in 1 document: Home (home)"],
      losses: [{ id: 'Button' }],
    };
    vi.mocked(fetch).mockImplementation(() =>
      Promise.resolve(jsonResponse({ message: 'The push …', details }, { ok: false, status: 400 }))
    );

    await expect(localessCliClient(baseOptions).pushSchemas([])).rejects.toThrow(LocalessApiError);
    const box = errorSpy.mock.calls.join('\n');
    expect(box).toContain("field 'label' goes, with content in 1 document");
    expect(box).toContain('Documents changed since they were checked');
  });

  it('keeps control characters of a document name out of the error box', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const details = { errors: ['with content in 1 document: Home\u001b[2K\u001b[1A\u0007\nfake line (home)'] };
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ message: 'No', details }, { ok: false, status: 400 })));

    await expect(localessCliClient(baseOptions).pushSchemas([])).rejects.toThrow(LocalessApiError);
    const box = errorSpy.mock.calls.join('\n');
    expect(box).toContain('Home [2K [1A fake line (home)');
    for (const sequence of ['\u001b[2K', '\u001b[1A', '\u0007']) expect(box).not.toContain(sequence);
  });

  it('says of a write sent twice that the first try may have gone through, and nothing of one that was not, or of a read', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fails = () => Promise.resolve(jsonResponse({}, { ok: false, status: 502 }));
    const answers = (body: unknown) => () => Promise.resolve(jsonResponse(body));
    const client = localessCliClient({ ...baseOptions, retryCount: 1, retryDelay: 1 });

    vi.mocked(fetch).mockImplementation(answers({ message: 'ok' }));
    await client.pushSchemas([]);
    vi.mocked(fetch).mockImplementationOnce(fails).mockImplementation(answers([]));
    await client.getPushLosses([]);
    await client.getSchemas();
    expect(warn).not.toHaveBeenCalled();

    vi.mocked(fetch)
      .mockImplementationOnce(fails)
      .mockImplementation(answers({ message: 'ok' }));
    await client.pushSchemas([]);
    vi.mocked(fetch).mockImplementationOnce(() => Promise.reject(new TypeError('fetch failed')));
    await client.deleteTranslationKeys(['a']);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0][0]).toMatch(/^Sent again: .* missing in the counts below\.$/);
  });

  it('pushSchemas throws when the request ultimately fails', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.reject(new Error('network down')));
    const client = localessCliClient({ ...baseOptions, retryCount: 0 });

    await expect(client.pushSchemas([])).rejects.toThrow('network down');
  });

  it('explains a connection that failed after the retries in one line', async () => {
    const refused = new TypeError('fetch failed', { cause: Object.assign(new Error(''), { code: 'ECONNREFUSED' }) });
    vi.mocked(fetch).mockRejectedValue(refused);
    const client = localessCliClient({ ...baseOptions, retryCount: 1 });

    await expect(client.getSpace()).rejects.toThrow(
      "Can't reach https://cms.example.com: connection refused (ECONNREFUSED). Tried 2 times; check the origin and your network."
    );
  });

  it.each(['cms.example.com', 'localhost:4200', 'ftp://cms.example.com'])('refuses the origin %s without a request', async origin => {
    const client = localessCliClient({ ...baseOptions, origin });

    await expect(client.getSpace()).rejects.toThrow(
      `"${origin}" is not a valid origin. Use the full address, e.g. https://cms.example.com`
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('explains an answer that is not JSON, as from an origin that is not Localess', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(new Response('<html></html>')));
    const client = localessCliClient(baseOptions);

    await expect(client.getSpace()).rejects.toThrow(/did not answer with JSON.*Localess 5\.0\.0.*@localess\/cli@4/);
  });

  it('never prints the token in the error box', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ message: 'Unauthorized' }, { ok: false, status: 401 })));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = localessCliClient(baseOptions);

    await expect(client.getSchemas()).rejects.toThrow(LocalessApiError);

    expect(errorSpy).toHaveBeenCalled();
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('mgt_token-123');
    errorSpy.mockRestore();
  });
});

// Error bodies as Localess sends them (`sendV1Error`): what goes wrong is in `details`, not in `message`.
describe('the details of an API error', () => {
  it('reads a text', () => {
    expect(detailLines({ details: 'Locale fr is not in space locales', message: 'Bad request', status: 'INVALID_ARGUMENT' })).toEqual([
      'Locale fr is not in space locales',
    ]);
  });

  it('reads the reasons a schema push was refused', () => {
    const body = {
      details: { errors: ["Page.hero: schema 'Hero' does not exist", "Card.kind: enum 'Size' is a node"] },
      message: 'Referential integrity check failed',
      status: 'FAILED_PRECONDITION',
    };
    expect(detailLines(body)).toEqual(["Page.hero: schema 'Hero' does not exist", "Card.kind: enum 'Size' is a node"]);
  });

  it('reads the refused translation keys', () => {
    const body = { details: { keys: ['bad key', 'trailing.'] }, message: 'Invalid translation keys', status: 'INVALID_ARGUMENT' };
    expect(detailLines(body)).toEqual(['Keys: bad key, trailing.']);
  });

  it('reads where a request body broke the rules, and any other object as JSON', () => {
    const issues = [
      { path: ['schemas', 0, 'fields', 0, 'source'], message: 'Invalid input: expected string, received undefined' },
      { path: [], message: 'Unrecognized key: "type"' },
    ];
    expect(detailLines({ details: { issues }, message: 'Bad request body', status: 'INVALID_ARGUMENT' })).toEqual([
      'schemas.0.fields.0.source: Invalid input: expected string, received undefined',
      '(body): Unrecognized key: "type"',
    ]);
    expect(detailLines({ details: { limit: 5 } })).toEqual(['{"limit":5}']);
  });

  it('reads nothing when there are no details', () => {
    expect(detailLines({ message: 'Not found', status: 'NOT_FOUND' })).toEqual([]);
    expect(detailLines(undefined)).toEqual([]);
    expect(detailLines({ details: '  ' })).toEqual([]);
  });

  it('shows at most 10 lines, then how many more', () => {
    const errors = Array.from({ length: 13 }, (_, i) => `error ${i + 1}`);
    expect(detailLines({ details: { errors } })).toEqual([...errors.slice(0, 10), '… and 3 more']);
  });

  it('prints them in the error box, one per line', async () => {
    const body = {
      details: { errors: ["Page.hero: schema 'Hero' does not exist", "Card.kind: enum 'Size' is a node"] },
      message: 'Referential integrity check failed',
      status: 'FAILED_PRECONDITION',
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(body, { ok: false, status: 400 })));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = localessCliClient({ origin: 'https://cms.example.com', spaceId: 'space-1', token: 'mgt_token-123', retryDelay: 0 });

    await expect(client.pushSchemas([])).rejects.toThrow(LocalessApiError);

    const box = stripVTControlCharacters(String(errorSpy.mock.calls[0][0]));
    expect(box).toMatch(/Details : Page\.hero: schema 'Hero' does not exist\s+│\n│\s+Card\.kind: enum 'Size' is a node/);
    errorSpy.mockRestore();
    vi.unstubAllGlobals();
  });
});
