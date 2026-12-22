import { applyLiveEdit } from '@localess/live-preview';
import type { Content } from '@localess/model';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getLivePayload, getLocalessClient, resolveAsset, resolveAssetDownload, resolveAssetOriginal } from './helpers.js';

describe('getLocalessClient', () => {
  afterEach(() => {
    delete (globalThis as any).localessClientInstance;
    vi.restoreAllMocks();
  });

  it('throws when no client has been initialized', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => getLocalessClient()).toThrow('[Localess] No client found.');
  });

  it('returns the client set on globalThis by virtual:localess-init', () => {
    const fakeClient = { getContentBySlug: vi.fn() } as any;
    (globalThis as any).localessClientInstance = fakeClient;

    expect(getLocalessClient()).toBe(fakeClient);
  });
});

describe('getLivePayload', () => {
  it('returns the edit of the document, with its links, references and assets', async () => {
    const edit = { data: { _id: '1', _schema: 'page' }, links: { l1: { id: 'l1' } as any }, references: {}, assets: {} };
    const result = await getLivePayload({ locals: { _localess_preview_edits: { 'doc-1': edit } } }, 'doc-1');

    expect(result).toEqual(edit);
  });

  it('returns an edit applyLiveEdit takes once its data is checked, as a page does', async () => {
    type Page = { _id: string; _schema: 'page'; title: string };
    const content = { id: 'doc-1', data: { _id: '1', _schema: 'page', title: 'Old' }, links: {} } as Content<Page>;
    const links = { l1: { id: 'l1' } as any };
    const locals = { _localess_preview_edits: { 'doc-1': { data: { _id: '1', _schema: 'page', title: 'New' }, links, assets: {} } } };

    const preview = await getLivePayload<Page>({ locals }, content.id);
    const shown: Content<Page> = preview.data ? applyLiveEdit(content, preview) : content;

    expect(shown).toEqual({ id: 'doc-1', data: { _id: '1', _schema: 'page', title: 'New' }, links });
  });

  it('returns the preview data of each edited document on the same page', async () => {
    const page = { _id: '1', _schema: 'page' };
    const header = { _id: '2', _schema: 'header' };
    const locals = { _localess_preview_edits: { 'doc-1': { data: page }, header: { data: header } } };

    expect(await getLivePayload({ locals }, 'doc-1')).toEqual({ data: page });
    expect(await getLivePayload({ locals }, 'header')).toEqual({ data: header });
  });

  it('returns an empty object for a document the editor has not edited', async () => {
    const data = { _id: '1', _schema: 'page' };
    const result = await getLivePayload({ locals: { _localess_preview_edits: { 'doc-1': { data } } } }, 'header');

    expect(result).toEqual({});
  });

  it('returns an empty object for an id that only an object prototype has', async () => {
    const result = await getLivePayload({ locals: { _localess_preview_edits: {} } }, 'constructor');

    expect(result).toEqual({});
  });

  it('returns an empty object when locals has no preview data', async () => {
    const result = await getLivePayload({ locals: {} }, 'doc-1');

    expect(result).toEqual({});
  });
});

describe('resolveAsset', () => {
  afterEach(() => {
    delete (globalThis as any).localessClientInstance;
  });

  it("delegates to the client's assetLink method", () => {
    const assetLink = vi.fn().mockReturnValue('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/logo.png?w=200');
    (globalThis as any).localessClientInstance = { assetLink };

    const asset = { kind: 'asset' as const, uri: 'logo.png' };
    const url = resolveAsset(asset, { w: 200 });

    expect(assetLink).toHaveBeenCalledWith(asset, { w: 200 });
    expect(url).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/logo.png?w=200');
  });
});

describe('resolveAssetOriginal', () => {
  afterEach(() => {
    delete (globalThis as any).localessClientInstance;
  });

  it("delegates to the client's assetOriginalLink method", () => {
    const assetOriginalLink = vi.fn().mockReturnValue('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/logo.png/original');
    (globalThis as any).localessClientInstance = { assetOriginalLink };

    const asset = { kind: 'asset' as const, uri: 'logo.png' };
    const url = resolveAssetOriginal(asset);

    expect(assetOriginalLink).toHaveBeenCalledWith(asset);
    expect(url).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/logo.png/original');
  });
});

describe('resolveAssetDownload', () => {
  afterEach(() => {
    delete (globalThis as any).localessClientInstance;
  });

  it("delegates to the client's assetDownloadLink method", () => {
    const assetDownloadLink = vi.fn().mockReturnValue('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/logo.png/download');
    (globalThis as any).localessClientInstance = { assetDownloadLink };

    const asset = { kind: 'asset' as const, uri: 'logo.png' };
    const url = resolveAssetDownload(asset);

    expect(assetDownloadLink).toHaveBeenCalledWith(asset);
    expect(url).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/logo.png/download');
  });
});
