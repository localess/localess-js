import { describe, expect, it } from 'vitest';

import type {
  AssetMetadata,
  Assets,
  AssetTransformParams,
  Content,
  ContentAsset,
  ContentData,
  ContentLink,
  ContentMetadata,
  ContentReference,
  ContentRichText,
  Links,
  Locale,
  References,
  Space,
  Translations,
} from './index.js';

describe('@localess/model shapes', () => {
  it('Locale', () => {
    const locale: Locale = { id: 'en', name: 'English' };
    expect(locale.id).toBe('en');
  });

  it('Space', () => {
    const locale: Locale = { id: 'en', name: 'English' };
    const space: Space = {
      id: 'space1',
      name: 'Demo',
      locales: [locale],
      defaultLocale: locale,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    expect(space.locales).toHaveLength(1);
  });

  it('ContentAsset', () => {
    const asset: ContentAsset = { kind: 'asset', uri: 'abc' };
    expect(asset.kind).toBe('asset');
  });

  it('ContentLink', () => {
    const link: ContentLink = { kind: 'link', target: '_self', type: 'url', uri: 'https://example.com' };
    expect(link.type).toBe('url');
  });

  it('ContentReference', () => {
    const reference: ContentReference = { kind: 'reference', uri: 'content-1' };
    expect(reference.kind).toBe('reference');
  });

  it('ContentRichText', () => {
    const richText: ContentRichText = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Title' }] },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Docs', marks: [{ type: 'bold' }, { type: 'link', attrs: { href: '/docs' } }] }],
        },
      ],
    };
    expect(richText.content).toHaveLength(2);

    // @ts-expect-error every node names its type
    const untyped: ContentRichText = { content: [] };
    // @ts-expect-error a link, asset or reference value is not rich text
    const link: ContentRichText = { type: 'doc', kind: 'link' };
    expect([untyped, link]).toHaveLength(2);
  });

  it('ContentMetadata', () => {
    const metadata: ContentMetadata = {
      createdAt: '2026-01-01T00:00:00.000Z',
      fullSlug: 'home',
      id: 'content-1',
      kind: 'document',
      name: 'Home',
      parentSlug: '',
      slug: 'home',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    expect(metadata.kind).toBe('document');
  });

  it('ContentData has only what Localess adds; an interface of your own satisfies it', () => {
    interface Page {
      _id: string;
      _schema: 'page';
      title?: string;
    }
    const page: Page = { _id: 'a1', _schema: 'page', title: 'Hello' };
    const content: Pick<Content<Page>, 'data'> = { data: page };
    const data: ContentData = page;

    expect(content.data?.title).toBe('Hello');
    expect(data._schema).toBe('page');
    // @ts-expect-error untyped content has no fields beyond _id and _schema: pass the generated type
    expect(data.title).toBe('Hello');
  });

  it('Content', () => {
    const content: Content = {
      createdAt: '2026-01-01T00:00:00.000Z',
      fullSlug: 'home',
      id: 'content-1',
      kind: 'document',
      locale: 'en',
      name: 'Home',
      parentSlug: '',
      slug: 'home',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    expect(content.id).toBe('content-1');
    expect(content.locale).toBe('en');
  });

  it('Content is always a document, and still a ContentMetadata', () => {
    const base = {
      createdAt: '2026-01-01T00:00:00.000Z',
      fullSlug: 'legal',
      id: 'content-2',
      locale: 'en',
      name: 'Legal',
      parentSlug: '',
      slug: 'legal',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const content: Content = { ...base, kind: 'document' };
    const kind: 'document' = content.kind;
    const metadata: ContentMetadata = content;
    // @ts-expect-error content endpoints serve documents only; folders appear only in Links
    const folder: Content = { ...base, kind: 'folder' };
    expect([kind, metadata.kind, folder.kind]).toEqual(['document', 'document', 'folder']);
  });

  it('References — what a value carries depends on the endpoint that produced it', () => {
    // For `resolveReference: true` the API strips the raw assets/links/references id arrays, so an
    // entry carries metadata, locale and data only. That is endpoint behaviour, documented on
    // `ContentFetchParams.resolveReference` rather than baked into the shared `References` type.
    interface Author {
      _id: string;
      _schema: 'author';
      employer: ContentReference;
    }
    const author: Author = { _id: 'author-1', _schema: 'author', employer: { kind: 'reference', uri: 'org-9' } };
    const references: References = {
      'author-1': {
        createdAt: '2026-01-01T00:00:00.000Z',
        data: author,
        fullSlug: 'authors/jane',
        id: 'author-1',
        kind: 'document',
        locale: 'en',
        name: 'Jane',
        parentSlug: 'authors',
        slug: 'jane',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    };
    // The edge is the `uri` on the `reference` field value, not a separate id array.
    expect((references['author-1'].data as Author | undefined)?.employer.uri).toBe('org-9');
    // Resolution stops at one level, so this endpoint never populates a nested map.
    expect(references['author-1'].references).toBeUndefined();
  });

  it('ContentMetadata has no locale — it types Links and getLinks(), which carry none', () => {
    const metadata: ContentMetadata = {
      createdAt: '2026-01-01T00:00:00.000Z',
      fullSlug: 'home',
      id: 'content-1',
      kind: 'document',
      name: 'Home',
      parentSlug: '',
      slug: 'home',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    // @ts-expect-error `locale` belongs on Content, never on ContentMetadata. This line failing to
    // error means someone added it to ContentMetadata, which would wrongly imply that `Links`
    // entries and `getLinks()` results carry a locale.
    expect(metadata.locale).toBeUndefined();
    expect(metadata.id).toBe('content-1');
  });

  it('Links/References/Assets', () => {
    const links: Links = {};
    const references: References = {};
    const assets: Assets = {};
    expect(Object.keys(links)).toHaveLength(0);
    expect(Object.keys(references)).toHaveLength(0);
    expect(Object.keys(assets)).toHaveLength(0);
  });

  it('Links/References/Assets: iteration yields present values only', () => {
    const links: Links = {
      'content-1': {
        id: 'content-1',
        name: 'Home',
        kind: 'document',
        slug: 'home',
        fullSlug: 'home',
        parentSlug: '',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    };
    const slugs: string[] = Object.values(links).map(link => link.fullSlug);
    const linkEntries: [string, ContentMetadata][] = Object.entries(links);
    const references: Content[] = Object.values({} as References);
    const assets: AssetMetadata[] = Object.values({} as Assets);
    expect(slugs).toEqual(['home']);
    expect(linkEntries).toHaveLength(1);
    expect(references).toEqual([]);
    expect(assets).toEqual([]);
  });

  it('AssetMetadata', () => {
    const metadata: AssetMetadata = { id: 'asset-1', name: 'hero-image', extension: '.jpg', type: 'image/jpeg', size: 204_800 };
    expect(metadata.extension).toBe('.jpg');
    expect(metadata.size).toBe(204_800);
  });

  it('AssetTransformParams', () => {
    const params: AssetTransformParams = { w: 800, h: 600, q: 80, f: 'webp' };
    expect(params.f).toBe('webp');
  });

  it('AssetTransformParams accepts every output format', () => {
    const formats: NonNullable<AssetTransformParams['f']>[] = ['webp', 'jpeg', 'png', 'avif'];
    const params: AssetTransformParams = { f: 'avif' };

    expect(params.f).toBe('avif');
    expect(formats).toHaveLength(4);
  });

  it('AssetTransformParams pairs a resize with an explicit format, to scale without converting', () => {
    const params: AssetTransformParams = { w: 200, f: 'jpeg' };

    expect(params).toEqual({ w: 200, f: 'jpeg' });
  });

  it('AssetTransformParams accepts every fit mode', () => {
    const fits: NonNullable<AssetTransformParams['fit']>[] = ['cover', 'contain', 'inside', 'outside', 'fill'];
    const params: AssetTransformParams = { w: 400, h: 300, fit: 'inside' };

    expect(params.fit).toBe('inside');
    expect(fits).toHaveLength(5);
  });

  it('AssetTransformParams leaves fit optional', () => {
    const params: AssetTransformParams = { w: 400, h: 300 };

    expect(params.fit).toBeUndefined();
  });

  it('Translations', () => {
    const translations: Translations = { 'nav.home': 'Home' };
    expect(translations['nav.home']).toBe('Home');
  });
});
