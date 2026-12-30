import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';

import { findAsset, findLink, findReference, LocalessApiError, localessAssets, localessClient } from '@localess/client';

import { edgeCasesFields, edgeCasesLegacyFields, nested, plainFields, translatedFields } from './mock-server/fixtures/fields.mts';
import { DRAFT_SUFFIX, home, HOME_TITLES } from './mock-server/fixtures/home.mts';
import { IDS } from './mock-server/fixtures/ids.mts';
import type { EdgeCases, Fields, Level, NestedPage, Page, Target, TargetRef } from './mock-server/fixtures/schemas.mts';
import { space } from './mock-server/fixtures/space.mts';
import { type MockServer, startMockServer } from './mock-server/server.mts';

let server: MockServer;

function client(token: 'public' | 'preview' = 'public') {
  return localessClient({
    origin: server.origin,
    spaceId: server.space.id,
    token: token === 'public' ? server.space.publicToken : server.space.previewToken,
    cacheTTL: false,
    retry: false,
  });
}

async function apiErrorOf(promise: Promise<unknown>): Promise<LocalessApiError> {
  try {
    await promise;
  } catch (error) {
    assert.ok(error instanceof LocalessApiError, `expected a LocalessApiError, got ${String(error)}`);
    return error;
  }
  assert.fail('expected the call to throw');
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

describe('@localess/client against the mock Localess API', () => {
  describe('getLinks', () => {
    it('lists every folder and published document', async () => {
      const links = await client().getLinks();
      assert.deepEqual(
        Object.values(links)
          .map(link => link.fullSlug)
          .sort(),
        [
          'blog',
          'blog/archive',
          'blog/archive/first-post',
          'blog/hello-world',
          'components',
          'fields',
          'fields/edge-cases',
          'fields/edge-cases-legacy',
          'fields/plain',
          'fields/translated',
          'home',
          'nested',
          'rich-text',
          'targets',
          'targets/alpha',
          'targets/beta',
          'targets/delta',
          'targets/gamma',
        ]
      );
    });

    it('filters by kind, parentSlug and excludeChildren', async () => {
      const documents = await client().getLinks({ kind: 'document' });
      assert.ok(Object.values(documents).every(link => link.kind === 'document'));

      const underBlog = await client().getLinks({ parentSlug: 'blog' });
      assert.deepEqual(
        Object.values(underBlog)
          .map(link => link.fullSlug)
          .sort(),
        ['blog/archive', 'blog/archive/first-post', 'blog/hello-world']
      );

      const directChildren = await client().getLinks({ parentSlug: 'blog', excludeChildren: true });
      assert.deepEqual(
        Object.values(directChildren)
          .map(link => link.fullSlug)
          .sort(),
        ['blog/archive', 'blog/hello-world']
      );
    });

    it('adds unpublished documents to a draft listing with a Preview token', async () => {
      const links = await client('preview').getLinks({ kind: 'document', version: 'draft' });
      const upcoming = Object.values(links).find(link => link.fullSlug === 'blog/upcoming');
      assert.ok(upcoming);
      assert.equal(upcoming.publishedAt, undefined);
    });
  });

  describe('content', () => {
    it('fetches a document by slug and by id', async () => {
      const bySlug = await client().getContentBySlug<Page>('home');
      const byId = await client().getContentById<Page>(bySlug.id);
      assert.equal(bySlug.kind, 'document');
      assert.equal(bySlug.data?.title, HOME_TITLES.en);
      assert.deepEqual(byId, bySlug);
    });

    it('serves each of the space locales, and the default for an unknown one', async () => {
      for (const [locale, title] of Object.entries(HOME_TITLES)) {
        const content = await client().getContentBySlug<Page>('home', { locale });
        assert.equal(content.locale, locale);
        assert.equal(content.data?.title, title);
      }
      const unknown = await client().getContentBySlug<Page>('home', { locale: 'xx' });
      assert.equal(unknown.locale, 'en');
      assert.equal(unknown.data?.title, HOME_TITLES.en);
    });

    it('falls back to the default locale for a locale the document lacks', async () => {
      const content = await client().getContentBySlug<Page>('blog/hello-world', { locale: 'ro' });
      assert.equal(content.locale, 'ro');
      assert.equal(content.data?.title, 'Hello from the blog');
    });

    it('fetches a nested slug', async () => {
      const content = await client().getContentBySlug<Page>('blog/archive/first-post');
      assert.equal(content.data?.title, 'The first post');
    });

    it('resolves links, references and assets only when asked', async () => {
      const plain = await client().getContentBySlug<Page>('blog/hello-world');
      assert.equal(plain.links, undefined);
      assert.equal(plain.references, undefined);
      assert.equal(plain.assets, undefined);

      const content = await client().getContentBySlug<Page>('blog/hello-world', {
        locale: 'de',
        resolveLink: true,
        resolveReference: true,
        resolveAsset: true,
      });
      const page = content.data;
      assert.ok(page);
      assert.equal(findLink(content.links, page.cta), '/home');
      assert.equal(findLink(content.links, page.website), 'https://localess.app');
      assert.equal(findReference<Page>(content.references, page.related)?.data?.title, HOME_TITLES.de);
      assert.equal(findAsset(content.assets, page.hero)?.type, 'image/png');
    });

    it('answers a map asked for as an empty one when the document points to nothing', async () => {
      const content = await client().getContentBySlug<Page>('blog/archive/first-post', {
        resolveLink: true,
        resolveReference: true,
        resolveAsset: true,
      });
      assert.deepEqual([content.links, content.references, content.assets], [{}, {}, {}]);
    });

    it('reads drafts with a Preview token', async () => {
      const content = await client('preview').getContentBySlug<Page>('home', { version: 'draft', locale: 'fr' });
      assert.equal(content.data?.title, HOME_TITLES.fr + DRAFT_SUFFIX);

      const upcoming = await client('preview').getContentBySlug<Page>('blog/upcoming', { version: 'draft' });
      assert.equal(upcoming.data?.title, 'Coming soon');
    });
  });

  describe('errors', () => {
    beforeEach(() => {
      mock.method(console, 'log', () => {});
      mock.method(console, 'error', () => {});
    });

    afterEach(() => {
      mock.restoreAll();
    });

    it('throws 403 with a hint naming the Preview token for a draft read with a Public token', async () => {
      const error = await apiErrorOf(client().getContentBySlug('home', { version: 'draft' }));
      assert.equal(error.status, 403);
      assert.match(error.hint, /preview/i);
    });

    it('throws 404 for an unknown slug, an unknown id and a never-published document', async () => {
      assert.equal((await apiErrorOf(client().getContentBySlug('missing'))).status, 404);
      assert.equal((await apiErrorOf(client().getContentById('missing'))).status, 404);
      assert.equal((await apiErrorOf(client().getContentBySlug('blog/upcoming'))).status, 404);
    });

    it('throws 401 for an unknown token or space, without leaking the token', async () => {
      const unknown = 'pub_UnknownToken0000000000000000000000000';
      const wrongToken = localessClient({ origin: server.origin, spaceId: server.space.id, token: unknown, retry: false });
      const error = await apiErrorOf(wrongToken.getLinks());
      assert.equal(error.status, 401);
      assert.doesNotMatch(error.url, new RegExp(unknown));

      const wrongSpace = localessClient({ origin: server.origin, spaceId: 'other', token: server.space.publicToken, retry: false });
      assert.equal((await apiErrorOf(wrongSpace.getLinks())).status, 401);
    });
  });

  describe('tokens', () => {
    it('refuses a Management token and a value without a prefix before any request', async () => {
      await fetch(`${server.origin}/__e2e/requests`, { method: 'DELETE' });
      for (const token of ['mgt_ManagementToken000000000000000000000', 'not-a-token']) {
        assert.throws(() => localessClient({ origin: server.origin, spaceId: server.space.id, token }), /^Error: \[Localess\] /);
      }
      assert.throws(
        () => localessClient({ origin: server.origin, spaceId: server.space.id, token: server.space.publicToken, version: 'draft' }),
        /needs a Preview token/
      );
      assert.deepEqual(await (await fetch(`${server.origin}/__e2e/requests`)).json(), []);
    });
  });

  describe('translations', () => {
    it('serves published translations per locale, the default for an unknown one, and drafts with a Preview token', async () => {
      assert.equal((await client().getTranslations('de')).hello, 'Hallo');
      assert.equal((await client().getTranslations('ru')).car, 'Машина');
      assert.equal((await client().getTranslations('xx')).hello, 'Hello');
      assert.equal((await client().getTranslations('en')).draftOnly, undefined);
      assert.equal((await client('preview').getTranslations('en', { version: 'draft' })).draftOnly, 'Hello (draft)');
    });
  });

  describe('assets', () => {
    it('serves the URLs localessAssets builds', async () => {
      const assets = localessAssets({ origin: server.origin, spaceId: server.space.id });
      const hero = { kind: 'asset' as const, uri: IDS.heroAsset };

      const rendition = await fetch(assets.assetLink(hero, { w: 800, f: 'webp' }));
      assert.equal(rendition.status, 200);
      assert.equal(rendition.headers.get('content-type'), 'image/png');

      const original = await fetch(assets.assetOriginalLink(hero));
      assert.equal(original.status, 200);
      assert.equal((await original.arrayBuffer()).byteLength, server.space.assets[0].metadata.size);

      const download = await fetch(assets.assetDownloadLink(hero));
      assert.match(download.headers.get('content-disposition') ?? '', /attachment; filename="hero\.png"/);
    });

    it('rejects the transform queries Localess rejects, and an unknown asset', async () => {
      const base = `${server.origin}/api/cdn/v1/spaces/${server.space.id}/assets/${IDS.redAsset}`;
      for (const [query, message] of [
        ['?w=0', "Unsupported 'w' value '0'. Expected a number between 1 and 8192."],
        ['?w=4e2', "Unsupported 'w' value '4e2'. Expected a whole number."],
        ['?q=101', "Unsupported 'q' value '101'. Expected a number between 1 and 100."],
        ['?f=gif', "Unsupported 'f' value 'gif'. Expected one of: webp, jpeg, png, avif."],
        ['?fit=stretch', "Unsupported 'fit' value 'stretch'. Expected one of: cover, contain, inside, outside, fill."],
      ]) {
        const response = await fetch(base + query);
        assert.equal(response.status, 400, query);
        assert.equal(((await response.json()) as { message: string }).message, message);
      }
      const original = await fetch(`${base}/original?w=100`);
      assert.equal(original.status, 400);
      assert.match(((await original.json()) as { message: string }).message, /^Unsupported 'w' parameter on this route/);

      const unknown = await fetch(`${server.origin}/api/cdn/v1/spaces/${server.space.id}/assets/${IDS.deletedAsset}`);
      assert.equal(unknown.status, 404);
    });
  });

  describe('field kinds (the platform\'s "Contents (all fields)" template)', () => {
    const all = { resolveLink: true, resolveReference: true, resolveAsset: true } as const;

    it('serves every field kind as stored, the same in every locale when nothing is translatable', async () => {
      for (const locale of ['en', 'fr']) {
        const content = await client().getContentBySlug<Fields>('fields/plain', { locale, ...all });
        assert.deepEqual(content.data, plainFields);
        assert.equal(content.locale, locale);
        assert.equal(findReference<Target>(content.references, content.data?.reference)?.data?.title, `Alpha (${locale})`);
        assert.deepEqual(
          content.data?.references.map(reference => findReference<Target>(content.references, reference)?.data?.title),
          [`Alpha (${locale})`, `Beta (${locale})`]
        );
        assert.equal(findAsset(content.assets, content.data?.asset)?.type, 'image/png');
        assert.deepEqual(
          content.data?.assets.map(asset => findAsset(content.assets, asset)?.name),
          ['red', 'readme']
        );
        assert.equal(findLink(content.links, content.data?.link), 'https://example.com/plain');
        assert.deepEqual(content.links, {}, 'a document without content links has an empty links map');
      }
    });

    it('serves each locale its own values, and a locale the template lacks the default ones', async () => {
      for (const locale of ['en', 'de', 'fr'] as const) {
        const content = await client().getContentBySlug<Fields>('fields/translated', { locale });
        assert.deepEqual(content.data, translatedFields[locale]);
      }
      const spanish = await client().getContentBySlug<Fields>('fields/translated', { locale: 'es' });
      assert.equal(spanish.locale, 'es');
      assert.deepEqual(spanish.data, translatedFields.en);
    });

    it('resolves the ids of every locale, whichever locale is read', async () => {
      const content = await client().getContentBySlug<Fields>('fields/translated', { locale: 'de', ...all });
      assert.equal(findLink(content.links, content.data?.link), '/targets/beta');
      assert.deepEqual(Object.keys(content.links ?? {}).sort(), [IDS.beta, IDS.gamma]);
      assert.deepEqual(Object.keys(content.assets ?? {}).sort(), [IDS.redAsset, IDS.blueAsset, IDS.readmeAsset].sort());
      assert.equal(findAsset(content.assets, content.data?.asset)?.name, 'blue');

      const english = await client().getContentBySlug<Fields>('fields/translated', { locale: 'en', ...all });
      assert.equal(findLink(english.links, english.data?.link), 'https://example.com/en');
      assert.deepEqual(Object.keys(english.links ?? {}).sort(), [IDS.beta, IDS.gamma]);
    });

    it('serves blocks five levels deep', async () => {
      const content = await client().getContentBySlug<NestedPage>('nested', { locale: 'de' });
      const titles: string[] = [];
      for (let level: Level | undefined = content.data?.child; level; level = level.child) titles.push(level.title);
      assert.deepEqual(
        titles,
        [1, 2, 3, 4, 5].map(n => `Level ${n} (de)`)
      );
      assert.equal(content.id, nested.id);
    });
  });

  describe('resolution rules (fields/edge-cases)', () => {
    const all = { resolveLink: true, resolveReference: true, resolveAsset: true } as const;

    it('resolves a published read to folders and published documents only, and leaves deleted targets out', async () => {
      const content = await client().getContentBySlug<EdgeCases>('fields/edge-cases', all);
      const data = content.data!;
      assert.deepEqual(data, edgeCasesFields);
      assert.deepEqual(Object.keys(content.links ?? {}), [IDS.targetsFolder]);
      assert.equal(findLink(content.links, data.folderLink), '/targets');
      assert.equal(findLink(content.links, data.unpublishedLink), '/not-found');
      assert.equal(findLink(content.links, data.deletedLink), '/not-found');
      assert.deepEqual(Object.keys(content.references ?? {}), [IDS.delta]);
      assert.equal(findReference(content.references, data.unpublishedReference), undefined);
      assert.equal(findReference(content.references, data.deletedReference), undefined);
      assert.deepEqual(content.assets, {}, 'a deleted asset is left out of the map, which is still there');
      assert.equal(findAsset(content.assets, data.deletedAsset), undefined);
    });

    it('leaves an empty link, reference or asset field out, which the helpers read as empty', async () => {
      const content = await client().getContentBySlug<EdgeCases>('fields/edge-cases', all);
      const data = content.data!;
      const assets = localessAssets({ origin: server.origin, spaceId: server.space.id });
      for (const field of ['emptyLink', 'emptyContentLink', 'emptyReference', 'emptyAsset'] as const)
        assert.equal(field in data, false, field);
      assert.equal(findLink(content.links, data.emptyLink as never), '#');
      assert.equal(findReference(content.references, data.emptyReference as never), undefined);
      assert.equal(findAsset(content.assets, data.emptyAsset as never), undefined);
      assert.equal(assets.assetLink(data.emptyAsset as never), '');
    });

    it('reads the empty fields of a document published before they were left out as empty too', async () => {
      const content = await client().getContentBySlug<EdgeCases>('fields/edge-cases-legacy', all);
      const data = content.data!;
      const assets = localessAssets({ origin: server.origin, spaceId: server.space.id });
      assert.deepEqual(data, edgeCasesLegacyFields);
      assert.equal('uri' in data.emptyLink!, false, 'a link never touched has no uri');
      assert.equal(data.emptyContentLink?.uri, null, 'a link picked, then cleared, has a null uri');
      assert.deepEqual(Object.keys(content.links ?? {}), [IDS.targetsFolder]);
      assert.deepEqual(Object.keys(content.references ?? {}), [IDS.delta]);
      assert.equal(findLink(content.links, data.emptyLink as never), '#');
      assert.equal(findLink(content.links, data.emptyContentLink as never), '#');
      assert.equal(findReference(content.references, data.emptyReference as never), undefined);
      assert.equal(findAsset(content.assets, data.emptyAsset as never), undefined);
      for (const link of [assets.assetLink, assets.assetOriginalLink, assets.assetDownloadLink]) {
        assert.equal(link(data.emptyAsset as never), '');
      }
      assert.equal(assets.assetLink(data.emptyAsset as never, { w: 800 }), '');
    });

    it('resolves references one level deep', async () => {
      const content = await client().getContentBySlug<EdgeCases>('fields/edge-cases', all);
      const delta = findReference<TargetRef>(content.references, content.data?.nestedReference);
      assert.equal(delta?.data?.title, 'Delta (en)');
      assert.equal(findReference(content.references, delta?.data?.reference), undefined);
      assert.equal(delta?.references, undefined);
      assert.equal(delta?.links, undefined);
    });

    it('resolves unpublished targets in a draft read', async () => {
      const content = await client('preview').getContentBySlug<EdgeCases>('fields/edge-cases', { version: 'draft', ...all });
      assert.equal(findLink(content.links, content.data?.unpublishedLink), '/targets/draft-only');
      assert.equal(findReference<Target>(content.references, content.data?.unpublishedReference)?.data?.title, 'Draft only (en)');
    });

    it('resolves UUIDs only', async () => {
      const legacy = { ...home, id: 'LegacyFirestoreId01' };
      const pointing = {
        ...home,
        id: IDS.helloWorld,
        slug: 'pointing',
        fullSlug: 'pointing',
        published: { en: { _id: 'p', _schema: 'Page', related: { kind: 'reference', uri: legacy.id } } as Page },
      };
      const other = await startMockServer({ space: { ...space, documents: [legacy, pointing] } });
      try {
        const content = await localessClient({
          origin: other.origin,
          spaceId: space.id,
          token: space.publicToken,
          cacheTTL: false,
          retry: false,
        }).getContentBySlug<Page>('pointing', { resolveReference: true });
        assert.deepEqual(content.references, {});
      } finally {
        await other.close();
      }
    });
  });

  describe('the cv redirect', () => {
    /** One for every published document: the latest publish of the space. */
    const publishedVersion = Math.max(...space.documents.flatMap(it => (it.publishedAt ? [Date.parse(it.publishedAt)] : [])));

    it('redirects a request without the current cv to the same one with it, which the client follows', async () => {
      await client().getContentBySlug('home', { locale: 'de', resolveLink: true });
      assert.deepEqual(
        server.requests.map(request => request.status),
        [302, 200]
      );
      assert.equal(server.requests[1].query.cv, String(publishedVersion));
      assert.equal(server.requests[1].query.locale, 'de');
      assert.equal(server.requests[1].query.resolveLink, 'true');
    });

    it('has one cv for all published documents, and one for the drafts', async () => {
      const cvOf = async (slug: string, version?: 'draft') => {
        server.clearRequests();
        await client(version && 'preview').getContentBySlug(slug, { version });
        return server.requests[1].query.cv;
      };
      assert.equal(await cvOf('blog/hello-world'), String(publishedVersion));
      const draft = await cvOf('home', 'draft');
      assert.equal(await cvOf('blog/hello-world', 'draft'), draft);
      assert.ok(Number(draft) >= publishedVersion);
    });

    it("names the query in the platform's order", async () => {
      const base = `${server.origin}/api/cdn/v1/spaces/${server.space.id}`;
      const token = server.space.publicToken;
      const location = async (path: string) => (await fetch(base + path, { redirect: 'manual' })).headers.get('location');

      assert.equal(
        await location(`/contents/slugs/home?resolveAsset&token=${token}&locale=fr`),
        `${base}/contents/slugs/home?cv=${publishedVersion}&locale=fr&token=${token}&resolveAsset=true`
      );
      assert.match((await location(`/links?kind=folder&token=${token}`)) ?? '', new RegExp(`/links\\?cv=\\d+&kind=folder&token=${token}$`));
      assert.match((await location(`/translations/de?token=${token}`)) ?? '', new RegExp(`/translations/de\\?cv=\\d+&token=${token}$`));
    });
  });

  describe('query rules', () => {
    const base = () => `${server.origin}/api/cdn/v1/spaces/${server.space.id}`;

    it('takes a bare flag as true, and answers 400 to any value but true or false', async () => {
      const bare = (await (
        await fetch(`${base()}/contents/slugs/blog/hello-world?resolveLink&token=${server.space.publicToken}`)
      ).json()) as {
        links?: object;
      };
      assert.ok(bare.links);

      const invalid = await fetch(`${base()}/contents/slugs/home?resolveLink=1&token=${server.space.publicToken}`);
      assert.equal(invalid.status, 400);
      assert.deepEqual(await invalid.json(), {
        details: 'resolveLink must be true or false, or no value',
        message: "Invalid 'resolveLink'.",
        status: 'INVALID_ARGUMENT',
      });
    });

    it('answers 400 to an unknown kind or version', async () => {
      const kind = await fetch(`${base()}/links?kind=page&token=${server.space.publicToken}`);
      assert.equal(kind.status, 400);
      assert.equal(((await kind.json()) as { details: string }).details, 'kind must be one of: document, folder');

      const version = await fetch(`${base()}/links?version=latest&token=${server.space.publicToken}`);
      assert.equal(version.status, 400);
      assert.equal(((await version.json()) as { message: string }).message, 'Unsupported version');
    });

    it('lists the root level for excludeChildren without parentSlug', async () => {
      const links = await client().getLinks({ excludeChildren: true });
      assert.ok(Object.values(links).every(link => link.parentSlug === ''));
      assert.ok(Object.values(links).some(link => link.fullSlug === 'targets'));
    });

    it('names the locale served in Content-Language', async () => {
      const content = await fetch(`${base()}/contents/slugs/home?locale=xx&token=${server.space.publicToken}`);
      assert.equal(content.headers.get('content-language'), 'en');
      const translations = await fetch(`${base()}/translations/fr?token=${server.space.publicToken}`);
      assert.equal(translations.headers.get('content-language'), 'fr');
    });

    it('answers a Management token on the CDN with 401 and where it belongs', async () => {
      const response = await fetch(`${base()}/links?token=mgt_${'a'.repeat(38)}`);
      assert.equal(response.status, 401);
      assert.match(JSON.stringify(await response.json()), /Authorization header on \/api\/management\/v1/);
    });

    it('answers a token of the wrong shape with 401 and no hint, as the platform does before any lookup', async () => {
      for (const token of ['mgt_short', 'pub_short', `pub_${'a'.repeat(39)}`, `abc_${'a'.repeat(38)}`, 'e2e-public-token']) {
        const response = await fetch(`${base()}/links?token=${token}`);
        assert.equal(response.status, 401, token);
        assert.deepEqual(await response.json(), { message: 'Missing or invalid API token', status: 'UNAUTHENTICATED' }, token);
      }
      const missing = await fetch(`${base()}/links`);
      assert.equal(missing.status, 401);
    });

    it('answers a well-shaped token it does not know with 401', async () => {
      const response = await fetch(`${base()}/links?token=prv_${'a'.repeat(38)}`);
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), { message: 'Missing or invalid API token', status: 'UNAUTHENTICATED' });
    });
  });

  describe('requests', () => {
    it('identifies the SDK and its version, with the token only in the query', async () => {
      await client().getLinks();
      const [request] = server.requests;
      assert.equal(request.headers['x-localess-agent'], 'Localess-JS-Client');
      assert.match(request.headers['x-localess-agent-version'] ?? '', /^\d+\.\d+\.\d+/);
      assert.equal(request.query.token, '***');
    });

    it('serves the Visual Editor sync script at the URL the client names', async () => {
      const response = await fetch(client().syncScriptUrl());
      assert.equal(response.status, 200);
      assert.match(await response.text(), /\.localess = new Sync\(\)/);
    });
  });
});
