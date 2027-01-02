import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';

import type { Space } from '@localess/model';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';
import { richTextFixtures } from '@localess/richtext/test-utils';

import { markdownHtml, richTextHtml } from '../page-checks.mts';
import { ASSET_BASE, richTextVariants } from '../rich-text-variants.mts';
import { IDS } from './fixtures/ids.mts';
import { markdown, richText } from './fixtures/rich-text.mts';
import { ANY_PREVIEW_TOKEN, ANY_SECRET_TOKEN, ANY_TOKEN, space } from './fixtures/space.mts';
import { planSchemaPush, zSchemaPush } from './platform-rules.mjs';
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
    for (const token of [space.publicToken, space.previewToken, space.managementToken]) {
      assert.match(token, /^(pub|prv|mgt)_[A-Za-z0-9]{38}$/);
    }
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

  it('tells the secret tokens from the Public one, for the playgrounds whose browser reads with it', () => {
    for (const token of [space.publicToken, space.previewToken, space.managementToken]) assert.ok(ANY_TOKEN.test(`"${token}"`), token);
    for (const token of [space.previewToken, space.managementToken]) assert.ok(ANY_SECRET_TOKEN.test(`"${token}"`), token);
    assert.ok(!ANY_SECRET_TOKEN.test(`"${space.publicToken}"`));
    assert.ok(!ANY_TOKEN.test('pub_… or `pub_your-public-token`'));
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

describe('the schema fixtures', () => {
  const schemas = new Map(space.schemas.map(schema => [schema.id, schema]));

  type Block = Record<string, unknown> & { _schema: string };

  /** What is wrong with a block against its schema: the block, the blocks in it, then the next. */
  function problems(block: Block, path: string): string[] {
    const schema = schemas.get(block._schema);
    if (!schema || schema.type === 'enum') return [`${path}: no schema ${block._schema}`];
    const fields = new Map((schema.fields ?? []).map(field => [field.name, field]));
    const missing = [...fields.values()].filter(field => field.required && block[field.name] === undefined);
    return [
      ...missing.map(field => `${path}: ${field.name} is required`),
      ...Object.entries(block).flatMap(([name, value]): string[] => {
        if (name === '_id' || name === '_schema') return [];
        const at = `${path}.${name}`;
        const field = fields.get(name);
        if (!field) return [`${at}: no such field in ${schema.id}`];
        const values = (Array.isArray(value) ? value : [value]) as unknown[];
        if (field.kind === 'schema' || field.kind === 'schemas') {
          return (values as Block[]).flatMap(item =>
            field.schemas?.includes(item._schema) ? problems(item, at) : [`${at}: ${item._schema} is not allowed`]
          );
        }
        if (field.kind === 'option' || field.kind === 'options') {
          const source = schemas.get(field.source);
          const allowed = source?.type === 'enum' ? (source.values ?? []).map(it => it.value) : [];
          return values.filter(item => !allowed.includes(item as string)).map(item => `${at}: ${item} is not in ${field.source}`);
        }
        if (['link', 'reference', 'asset'].includes(field.kind.replace(/s$/, ''))) {
          const kinds = (values as { kind?: string }[]).map(item => item.kind);
          return kinds.filter(kind => kind !== field.kind.replace(/s$/, '')).map(kind => `${at}: a ${kind}, not a ${field.kind}`);
        }
        return [];
      }),
    ];
  }

  it('are what the documents are made of', () => {
    const found = space.documents.flatMap(document =>
      [document.published ?? {}, document.draft].flatMap(versions =>
        Object.entries(versions).flatMap(([locale, data]) => {
          const root = schemas.get(data._schema)?.type === 'root' ? [] : [`${document.fullSlug}: ${data._schema} is no root schema`];
          return [...root, ...problems(data, `${document.fullSlug} (${locale})`)];
        })
      )
    );
    assert.deepEqual(found, []);
  });

  it('are what Localess would take in a push', () => {
    assert.equal(zSchemaPush.safeParse({ schemas: space.schemas }).success, true);
    assert.deepEqual(planSchemaPush(new Map(), space.schemas).errors, []);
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

  it('names its version on every Management API answer, refusals included, and on no other', async () => {
    const version = async (path: string) => (await fetch(`${server.origin}${path}`)).headers.get('x-localess-version');
    assert.match((await version(`/api/management/v1/spaces/${server.space.id}`)) ?? '', /^\d+\.\d+\.\d+/); // 401
    assert.equal(await version(`/api/cdn/v1/spaces/${server.space.id}/links?token=${server.space.publicToken}`), null);
  });

  it('refuses only a CLI below `minimumCliVersion`, with 426', async () => {
    const strict = await startMockServer({ minimumCliVersion: '5.10.0' });
    const ask = (headers: Record<string, string>) =>
      fetch(`${strict.origin}/api/management/v1/spaces/${strict.space.id}`, {
        headers: { authorization: `Bearer ${strict.space.managementToken}`, ...headers },
      });
    const agent = { 'x-localess-agent': 'Localess-CLI-Client' };
    try {
      const refused = await ask({ ...agent, 'x-localess-agent-version': '5.9.0' });
      assert.equal(refused.status, 426);
      assert.deepEqual(await refused.json(), {
        message: 'This endpoint needs Localess-CLI-Client 5.10.0 or later',
        status: 'FAILED_PRECONDITION',
        details: { agent: 'Localess-CLI-Client', minimumVersion: '5.10.0' },
      });
      assert.equal((await ask({ ...agent, 'x-localess-agent-version': '5.10.0-dev.1' })).status, 200);
      assert.equal((await ask({})).status, 200);
    } finally {
      await strict.close();
    }
  });

  it('refuses a CLI below 5.4.0 on the schema routes alone, as the platform', async () => {
    const ask = async (path: string) => {
      const response = await fetch(`${server.origin}/api/management/v1/spaces/${server.space.id}${path}`, {
        headers: {
          authorization: `Bearer ${server.space.managementToken}`,
          'x-localess-agent': 'Localess-CLI-Client',
          'x-localess-agent-version': '5.1.0',
        },
      });
      return response.status;
    };
    assert.deepEqual([await ask('/schemas'), await ask('/schemas/deprecated')], [426, 426]);
    assert.deepEqual([await ask(''), await ask('/translations/keys')], [200, 200]);
  });

  describe('Management API', () => {
    const management = (path = '', init: RequestInit = {}) =>
      fetch(`${server.origin}/api/management/v1/spaces/${server.space.id}${path}`, {
        ...init,
        headers: { authorization: `Bearer ${server.space.managementToken}`, ...init.headers },
      });

    afterEach(() => {
      server.reset();
    });

    it('takes the Management token in the Authorization header only, and is never cached', async () => {
      const space = await management();
      assert.equal(space.status, 200);
      assert.equal(space.headers.get('cache-control'), 'no-store');
      assert.deepEqual(((await space.json()) as Space).defaultLocale, { id: 'en', name: 'English' });

      for (const authorization of [
        '',
        server.space.managementToken,
        `Bearer ${server.space.previewToken}`,
        `Bearer mgt_${'x'.repeat(38)}`,
      ]) {
        const refused = await management(`?token=${server.space.managementToken}`, { headers: { authorization } });
        assert.equal(refused.status, 401, authorization);
        assert.equal(refused.headers.get('www-authenticate'), 'Bearer');
        assert.deepEqual(await refused.json(), { message: 'Missing or invalid API token', status: 'UNAUTHENTICATED' });
      }
    });

    it('lets no web page read it', async () => {
      const response = await management('/schemas', { headers: { origin: 'http://localhost:5173' } });
      assert.equal(response.headers.get('access-control-allow-origin'), null);
    });

    it('says which values of a body are wrong', async () => {
      const body = { schemas: [{ id: 'quote', type: 'node', fields: [{ name: 'text', kind: 'sound' }] }] };
      const response = await management('/schemas', { method: 'POST', body: JSON.stringify(body) });
      assert.equal(response.status, 400);
      const { message, details } = (await response.json()) as {
        message: string;
        details: { issues: { path: unknown[]; message: string }[] };
      };
      assert.equal(message, 'Bad request body');
      assert.deepEqual(details.issues[0].path, ['schemas', 0, 'fields', 0, 'kind']);
      assert.match(details.issues[0].message, /^Field kind must be one of: /);
    });

    it('refuses a body of more than 100,000 values before it checks the token', async () => {
      const push = (keys: number) => {
        const values = Object.fromEntries(Array.from({ length: keys }, (_, i) => [`k${i}`, 'x']));
        return management('/translations/en/create', { method: 'POST', body: JSON.stringify({ values }), headers: { authorization: '' } });
      };
      // The body and its `values` count too.
      assert.equal((await push(99_998)).status, 401);
      const refused = await push(99_999);
      assert.equal(refused.status, 413);
      assert.deepEqual(await refused.json(), {
        message: 'The request holds more than 100,000 values',
        error: 'Payload Too Large',
        statusCode: 413,
      });
    });

    it('keeps its writes until a reset, and never changes the fixtures', async () => {
      const count = async () => ((await (await management('/schemas')).json()) as unknown[]).length;
      const push = () => management('/schemas', { method: 'POST', body: JSON.stringify({ schemas: [{ id: 'quote', type: 'node' }] }) });
      const before = space.schemas.length;
      assert.equal((await push()).status, 200);
      assert.equal(await count(), before + 1);
      assert.equal((await fetch(`${server.origin}/__e2e/reset`, { method: 'POST' })).status, 200);
      assert.equal(await count(), before);
      assert.equal(space.schemas.length, before);
    });

    it('fails on a fault of its own, not on one of the CDN API', async () => {
      server.addFaults([{ path: 'translations/de', status: 500 }]);
      assert.equal((await management('/translations/de')).status, 200);
      server.clearFaults();
      server.addFaults([{ api: 'management', path: 'translations/de', status: 500 }]);
      assert.equal((await management('/translations/de')).status, 500);
      server.clearFaults();
    });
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
