import type { AssetMetadata, Content, ContentMetadata } from '@localess/model';
import { describe, expect, expectTypeOf, it } from 'vitest';

import type { EventToAppOf } from './events.js';
import { applyLiveEdit, type LiveEdit } from './live-edit.js';

type Page = { _id: string; _schema: 'page'; title?: string };

const target = (id: string): ContentMetadata => ({
  id,
  kind: 'document',
  name: id,
  slug: id,
  fullSlug: id,
  parentSlug: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});
const reference = (id: string): Content => ({ ...target(id), kind: 'document', locale: 'en', data: { _id: id, _schema: 'author' } });
const image: AssetMetadata = { id: 'hero', name: 'hero', extension: '.png', type: 'image/png', size: 1, alt: 'A mountain' };

const fetched: Content<Page> = {
  ...target('home'),
  kind: 'document',
  locale: 'en',
  data: { _id: 'root', _schema: 'page', title: 'Stored' },
};
const data = { _id: 'root', _schema: 'page', title: 'Edited' };

describe('applyLiveEdit', () => {
  it('replaces the data and the maps the page asked for, empty ones included, and changes neither argument', () => {
    const document: Content<Page> = { ...fetched, links: { about: target('about') }, references: {}, assets: {} };
    const edit: LiveEdit = { data, links: { pricing: target('pricing') }, references: { ann: reference('ann') }, assets: { hero: image } };
    const before = structuredClone({ document, edit });

    expect(applyLiveEdit(document, edit)).toEqual({ ...fetched, ...edit });
    expect({ document, edit }).toEqual(before);
  });

  it('adds no map the page did not ask for, so a forgotten resolve flag shows in the editor too', () => {
    const edited = applyLiveEdit(
      { ...fetched, links: {} },
      { data, links: { pricing: target('pricing') }, references: { ann: reference('ann') }, assets: { hero: image } }
    );

    expect(edited.links).toHaveProperty('pricing');
    expect(edited).not.toHaveProperty('references');
    expect(edited).not.toHaveProperty('assets');
  });

  it('keeps the maps of the edit before when the editor could not read them', () => {
    const first = applyLiveEdit({ ...fetched, links: {} }, { data, links: { pricing: target('pricing') } });
    const second = applyLiveEdit(first, { data: { ...data, title: 'Typed' } });

    expect(second.data).toMatchObject({ title: 'Typed' });
    expect(second.links).toHaveProperty('pricing');
  });

  it('takes the input and change events as they are, and keeps the type of the document', () => {
    const event: EventToAppOf<'input' | 'change'> = { type: 'input', documentId: 'home', data, links: {} };
    const page = applyLiveEdit(fetched, event);

    expectTypeOf(page).toEqualTypeOf<Content<Page>>();
    expect(page).not.toHaveProperty('type');
    expect(page).not.toHaveProperty('documentId');
  });
});
