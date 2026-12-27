import { applyLiveEdit } from '@localess/live-preview';
import type { Content } from '@localess/model';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getLivePayload, resolveAsset, resolveAssetDownload, resolveAssetOriginal } from './helpers.js';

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

  it('takes the locals of a site that declares its own App.Locals', async () => {
    const locals: { startedAt: number } = { startedAt: 1 };

    expect(await getLivePayload({ locals }, 'doc-1')).toEqual({});
  });

  it('returns an empty object when locals has no preview data', async () => {
    const result = await getLivePayload({ locals: {} }, 'doc-1');

    expect(result).toEqual({});
  });
});

describe('asset URLs', () => {
  const asset = { kind: 'asset' as const, uri: 'a/b' };
  const base = 'https://cms.example.com/api/cdn/v1/spaces/space-1/assets/';

  beforeEach(() => {
    vi.stubGlobal('__LOCALESS_ASTRO_ASSET_PATH__', base);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('point to the space of the integration', () => {
    expect(resolveAsset(asset)).toBe(`${base}a%2Fb`);
    expect(resolveAsset(asset, { w: 800 })).toBe(`${base}a%2Fb?w=800`);
    expect(resolveAssetOriginal(asset)).toBe(`${base}a%2Fb/original`);
    expect(resolveAssetDownload(asset)).toBe(`${base}a%2Fb/download`);
  });

  it.each([undefined, { kind: 'asset' }, { kind: 'asset', uri: '' }])('are empty for an empty field: %o', empty => {
    expect(resolveAsset(empty as any)).toBe('');
    expect(resolveAsset(empty as any, { w: 800 })).toBe('');
    expect(resolveAssetOriginal(empty as any)).toBe('');
    expect(resolveAssetDownload(empty as any)).toBe('');
  });

  it('refuse a size that is not a whole number in range', () => {
    expect(() => resolveAsset(asset, { w: 0 })).toThrow(TypeError);
  });

  it('are empty without the integration', () => {
    vi.unstubAllGlobals();

    expect(resolveAsset(asset)).toBe('');
  });
});
