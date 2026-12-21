import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';

import { ANY_PREVIEW_TOKEN, space } from './fixtures/space.mts';
import { type Fault, type MockServer, type RecordedRequest, startMockServer } from './server.mts';

let server: MockServer;

before(async () => {
  server = await startMockServer();
});

after(async () => {
  await server.close();
});

describe('fixture tokens', () => {
  it('have the platform shape', () => {
    for (const token of [space.publicToken, space.previewToken]) assert.match(token, /^(pub|prv)_[A-Za-z0-9]{38}$/);
  });

  it('finds any Preview token in a page, and nothing that only looks like one', () => {
    for (const text of [space.previewToken, `{"token":"prv_${'Z9'.repeat(19)}"}`, `?token=prv_${'a'.repeat(38)}&locale=en`]) {
      assert.ok(ANY_PREVIEW_TOKEN.test(text), text);
    }
    for (const text of [
      space.publicToken,
      'a Preview token (`prv_…`)',
      `prv_${'a'.repeat(37)}`,
      `prv_${'a'.repeat(39)}`,
      `xprv_${'a'.repeat(38)}`,
    ]) {
      assert.ok(!ANY_PREVIEW_TOKEN.test(text), text);
    }
  });
});

describe('mock server', () => {
  it('answers a browser preflight with the origin and headers it asked for', async () => {
    const response = await fetch(`${server.origin}/api/cdn/v1/spaces/${server.space.id}/links`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'content-type,x-localess-agent,x-localess-agent-version',
      },
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.equal(response.headers.get('access-control-allow-headers'), 'content-type,x-localess-agent,x-localess-agent-version');
  });

  it('serves the Visual Editor stand-in, without recording it', async () => {
    await fetch(`${server.origin}/__e2e/requests`, { method: 'DELETE' });
    const response = await fetch(`${server.origin}/__e2e/editor?src=${encodeURIComponent('http://localhost:4600/en')}`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /^text\/html/);
    const page = await response.text();
    assert.match(page, /<iframe id="preview"/);
    assert.match(page, /window\.e2eEditor = editor/);
    assert.deepEqual(await (await fetch(`${server.origin}/__e2e/requests`)).json(), []);
  });

  it("serves the platform's Visual Editor sync script", async () => {
    const response = await fetch(`${server.origin}/scripts/sync-v1.js`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /^text\/javascript/);
    const script = await response.text();
    assert.match(script, /type: 'ping', protocol: PROTOCOL, sdk, scriptOrigin/);
    assert.doesNotThrow(() => new Function(script));
  });

  it('records requests with the token masked, readable and clearable over HTTP', async () => {
    await fetch(`${server.origin}/__e2e/requests`, { method: 'DELETE' });
    await fetch(`${server.origin}/api/cdn/v1/spaces/${server.space.id}/translations/en?token=${server.space.publicToken}`);

    const recorded = (await (await fetch(`${server.origin}/__e2e/requests`)).json()) as RecordedRequest[];
    assert.equal(recorded.length, 2, 'the cv redirect, then the answer');
    assert.equal(recorded[0].path, `/api/cdn/v1/spaces/${server.space.id}/translations/en`);
    assert.deepEqual(recorded[0].query, { token: '***' });
    assert.deepEqual(
      recorded.map(request => request.status),
      [302, 200]
    );
    assert.ok(!JSON.stringify(recorded).includes(server.space.publicToken));
  });

  it('answers unknown routes with 404 and writes with 405, in the API error shape', async () => {
    const missing = await fetch(`${server.origin}/api/cdn/v1/spaces/${server.space.id}/unknown?token=${server.space.publicToken}`);
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { message: 'Not found', status: 'NOT_FOUND' });

    const write = await fetch(`${server.origin}/api/cdn/v1/spaces/${server.space.id}/links`, { method: 'POST' });
    assert.equal(write.status, 405);
  });

  describe('faults', () => {
    const cdn = (path: string, query = '') =>
      `${server.origin}/api/cdn/v1/spaces/${server.space.id}/${path}?token=${server.space.publicToken}${query}`;

    beforeEach(() => {
      server.clearRequests();
    });

    afterEach(() => {
      server.clearFaults();
    });

    it('answers a status in the API error shape, with Retry-After, for the matching path only', async () => {
      server.addFaults([{ path: 'translations/de', status: 429, retryAfter: 2 }]);

      const failed = await fetch(cdn('translations/de'), { redirect: 'manual' });
      assert.equal(failed.status, 429);
      assert.equal(failed.headers.get('retry-after'), '2');
      assert.deepEqual(await failed.json(), { message: 'Failed by an e2e fault (429).', status: 'RESOURCE_EXHAUSTED' });

      const other = await fetch(cdn('translations/en'), { redirect: 'manual' });
      assert.equal(other.status, 302);
      assert.deepEqual(
        server.requests.map(request => [request.status, request.fault]),
        [
          [429, true],
          [302, undefined],
        ]
      );
    });

    it('matches the locale when given, and stops after `times` requests', async () => {
      server.addFaults([{ path: 'contents/slugs/home', locale: 'de', status: 503, times: 1 }]);

      assert.equal((await fetch(cdn('contents/slugs/home', '&locale=fr'), { redirect: 'manual' })).status, 302);
      assert.equal((await fetch(cdn('contents/slugs/home', '&locale=de'), { redirect: 'manual' })).status, 503);
      assert.equal((await fetch(cdn('contents/slugs/home', '&locale=de'), { redirect: 'manual' })).status, 302);
    });

    it('drops the connection, recorded with status 0', async () => {
      server.addFaults([{ path: 'links', drop: true }]);

      await assert.rejects(fetch(cdn('links')));
      assert.deepEqual(
        server.requests.map(request => [request.status, request.fault]),
        [[0, true]]
      );
    });

    it('delays the normal answer', async () => {
      server.addFaults([{ path: 'links', delayMs: 300, times: 1 }]);

      const started = Date.now();
      const response = await fetch(cdn('links'), { redirect: 'manual' });
      assert.equal(response.status, 302);
      assert.ok(Date.now() - started >= 280, `answered after ${Date.now() - started} ms`);
    });

    it('adds, lists and clears faults over HTTP', async () => {
      const fault: Fault = { path: 'links', status: 500, times: 2 };
      const added = await fetch(`${server.origin}/__e2e/faults`, { method: 'POST', body: JSON.stringify([fault]) });
      assert.equal(added.status, 200);
      assert.deepEqual(await added.json(), [{ ...fault, left: 2 }]);

      assert.equal((await fetch(cdn('links'), { redirect: 'manual' })).status, 500);
      assert.deepEqual(await (await fetch(`${server.origin}/__e2e/faults`)).json(), [{ ...fault, left: 1 }]);

      const bad = await fetch(`${server.origin}/__e2e/faults`, { method: 'POST', body: '{"path":"links"}' });
      assert.equal(bad.status, 400);

      assert.deepEqual(await (await fetch(`${server.origin}/__e2e/faults`, { method: 'DELETE' })).json(), []);
      assert.equal((await fetch(cdn('links'), { redirect: 'manual' })).status, 302);
    });
  });
});
