import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';

import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';
import { richTextFixtures } from '@localess/richtext/test-utils';

import { markdownHtml, richTextHtml } from '../page-checks.mts';
import { ASSET_BASE, richTextVariants } from '../rich-text-variants.mts';
import { IDS } from './fixtures/ids.mts';
import { markdown, richText } from './fixtures/rich-text.mts';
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

/** Every node and mark type of a rich text value. */
function richTextTypes(value: unknown, types = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const item of value) richTextTypes(item, types);
  else if (value && typeof value === 'object') {
    const { type, content, marks } = value as { type?: string; content?: unknown; marks?: unknown };
    if (type) types.add(type);
    richTextTypes(content, types);
    richTextTypes(marks, types);
  }
  return types;
}

describe('fixture rich text', () => {
  it('has every node and mark of the corpus the framework packages are tested with', () => {
    const types = richTextTypes({ content: richTextFixtures.map(fixture => fixture.input) });
    // One fixture has a type the model does not know, which no field holds.
    types.delete('schema');
    assert.deepEqual([...richTextTypes(richText)].sort(), [...types].sort());
  });

  it('renders the types that must show as markup, and its unsafe link as text', () => {
    const html = richTextHtml(richText);
    for (const part of [
      '<h1>H1</h1>',
      '<h6>H6</h6>',
      '<strong>Bold</strong>',
      '<em>Italic</em>',
      '<s>Strike</s>',
      '<u>Underline</u>',
      '<code>Code is Here</code>',
      '<ol start="3">',
      '<ul><li><p>First</p><ul><li><p>Nested</p></li></ul></li>',
      '<pre><code class="language-typescript">',
      '<blockquote><p>Quote</p><ul>',
      '<hr>',
      '<a href="https://example.com/rich-text" rel="noopener noreferrer nofollow" target="_blank">Link</a>',
      '<p>Unsafe link</p>',
      '<p>A line<br>after a break</p>',
      `<img alt="Red asset" src="${ASSET_BASE}${IDS.redAsset}"><p>Inline <img alt="Blue asset"`,
      `<img alt="Linked asset" src="${ASSET_BASE}${IDS.redAsset}"></a> and <img alt="Pasted image"`,
      '<th align="right">Value</th>',
      '<td align="center">a<br>b</td>',
      `<td><img alt="Asset in a cell" src="${ASSET_BASE}${IDS.blueAsset}"></td><td align="right"></td>`,
      '&lt;b>1 &lt; 2 &amp; 3&lt;/b>',
    ]) {
      assert.ok(html.includes(part), `${part} in ${html}`);
    }
  });

  it('parses its markdown into the same types, keeping raw HTML as text', () => {
    const { doc } = parseMarkdownToRichText(markdown);
    assert.deepEqual([...richTextTypes(doc)].sort(), [...richTextTypes(richText)].sort());
    const html = markdownHtml(markdown);
    for (const part of [
      '<h1>Markdown H1</h1>',
      '<h2>Setext heading</h2>',
      '<ol start="3">',
      '</a> and unsafe link</p>',
      '&lt;script>window.e2eInjected = true&lt;/script>',
      '&lt;img src="x"',
      '"> and unsafe image</p>',
      '>in a link <img ',
      '1 &lt; 2 &amp; 3.<br>A line after a break.</p>',
      '<th align="right">Value</th>',
      '<td align="center">a | b</td>',
    ]) {
      assert.ok(html.includes(part), `${part} in ${html}`);
    }
  });
});

describe('the rich text page', () => {
  it('replaces every node and mark of the model, and gives every element an attribute', () => {
    const variants = richTextVariants({ richtext: richText, markdown });
    const types = [...richTextTypes(richText)].filter(type => type !== 'doc' && type !== 'text');
    const overridden = (name: string) =>
      [...new Set([...variants[name].matchAll(/data-override="(\w+)"/g)].map(([, type]) => type))].sort();
    assert.deepEqual(overridden('replaced-richtext'), [...types, 'h1'].sort());
    assert.deepEqual(overridden('replaced-markdown'), [...types, 'h1'].sort());
    for (const name of ['attributes-richtext', 'attributes-markdown']) {
      const bare = variants[name].match(/<(?!code>[^<]*<\/code><\/pre>|(?:thead|tbody)>)[a-z][a-z0-9]*>/g) ?? [];
      assert.deepEqual(bare, [], `elements without an attribute in ${name}`);
    }
    for (const name of ['text-richtext', 'text-markdown']) {
      const withoutLinkedImages = variants[name].replace(/<a [^>]*><img[^>]*><\/a>/g, '');
      assert.doesNotMatch(withoutLinkedImages, /<(strong|em|s|u|a)\b/);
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
