import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';

import { LocalessApiError, localessClient, type LocalessClientOptions, LocalessNetworkError } from '@localess/client';

import { type MockServer, startMockServer } from './mock-server/server.mts';

let server: MockServer;

function client(options: Partial<LocalessClientOptions> = {}) {
  return localessClient({
    origin: server.origin,
    spaceId: server.space.id,
    token: server.space.previewToken,
    cacheTTL: false,
    retry: { attempts: 3, baseDelayMs: 1, maxDelayMs: 5000 },
    ...options,
  });
}

async function errorOf(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    assert.ok(error instanceof Error, `expected an Error, got ${String(error)}`);
    return error;
  }
  assert.fail('expected the call to throw');
}

function statuses() {
  return server.requests.map(request => (request.fault ? `${request.status} fault` : String(request.status)));
}

before(async () => {
  server = await startMockServer();
});

after(async () => {
  await server.close();
});

beforeEach(() => {
  server.clearRequests();
});

afterEach(() => {
  server.clearFaults();
});

describe('@localess/client against a failing Localess API', () => {
  it('retries a 503 and resolves, following the cv redirect on the retry', async () => {
    server.addFaults([{ path: 'translations/en', status: 503, times: 1 }]);

    const translations = await client().getTranslations('en');

    assert.equal(translations['locale.en'], 'English');
    assert.deepEqual(statuses(), ['503 fault', '302', '200']);
  });

  it('gives up after its attempts with a LocalessApiError naming them', async () => {
    server.addFaults([{ path: 'contents/slugs/home', status: 503 }]);

    const error = await errorOf(client().getContentBySlug('home'));

    assert.ok(error instanceof LocalessApiError);
    assert.equal(error.status, 503);
    assert.equal(error.attempts, 3);
    assert.deepEqual(statuses(), ['503 fault', '503 fault', '503 fault']);
  });

  it('waits the Retry-After of a 429 before it retries', async () => {
    server.addFaults([{ path: 'links', status: 429, retryAfter: 1, times: 1 }]);

    const started = Date.now();
    await client().getLinks();

    assert.ok(Date.now() - started >= 950, `retried after ${Date.now() - started} ms`);
    assert.deepEqual(statuses(), ['429 fault', '302', '200']);
  });

  for (const status of [400, 401, 403, 404]) {
    it(`does not retry a ${status}`, async () => {
      server.addFaults([{ path: 'links', status }]);

      const error = await errorOf(client().getLinks());

      assert.ok(error instanceof LocalessApiError);
      assert.equal(error.status, status);
      assert.deepEqual(statuses(), [`${status} fault`]);
    });
  }

  it('retries a dropped connection, then gives up with a LocalessNetworkError', async () => {
    server.addFaults([{ path: 'links', drop: true }]);

    const error = await errorOf(client().getLinks());

    assert.ok(error instanceof LocalessNetworkError, `got ${error.name}`);
    assert.equal(error.attempts, 3);
    assert.deepEqual(statuses(), ['0 fault', '0 fault', '0 fault']);
  });

  it('gives up on an answer slower than timeoutMs with a LocalessNetworkError', async () => {
    server.addFaults([{ path: 'links', delayMs: 1000 }]);

    const started = Date.now();
    const error = await errorOf(client({ timeoutMs: 200, retry: false }).getLinks());

    assert.ok(error instanceof LocalessNetworkError, `got ${error.name}`);
    assert.ok(Date.now() - started < 900, `gave up after ${Date.now() - started} ms`);
  });

  it('does not cache a failure: the next call after an outage fetches and resolves', async () => {
    const cached = client({ cacheTTL: 300, retry: false });
    server.addFaults([{ path: 'translations/de', status: 503 }]);
    await errorOf(cached.getTranslations('de'));

    server.clearFaults();
    const translations = await cached.getTranslations('de');

    assert.equal(translations['locale.de'], 'Deutsch');
    assert.deepEqual(statuses(), ['503 fault', '302', '200']);
  });

  it('keeps the token out of every error it throws', async () => {
    server.addFaults([
      { path: 'links', status: 503 },
      { path: 'translations/en', drop: true },
    ]);

    const errors = [await errorOf(client().getLinks()), await errorOf(client().getTranslations('en'))];

    for (const error of errors) {
      const shown = [error.message, String(error), JSON.stringify(error), String((error as { cause?: unknown }).cause)].join('\n');
      assert.ok(!shown.includes(server.space.previewToken), `${error.name} shows the token`);
    }
  });
});
