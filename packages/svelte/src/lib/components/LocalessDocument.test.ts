import { cleanup, render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

import LocaleProbe from '../__fixtures__/locale-probe.svelte';
import MapsProbe from '../__fixtures__/maps-probe.svelte';
import TitleProbe from '../__fixtures__/title-probe.svelte';
import * as state from '../client.js';
import { defineLocaless } from '../client.js';
import LocalessDocument from './LocalessDocument.svelte';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' };

const maps = (name: string) => ({
  links: { x: { slug: `${name}-link` } },
  references: { x: { slug: `${name}-reference` } },
  assets: { x: { name: `${name}-asset` } },
});

describe('LocalessDocument', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders the registered component using document.data', () => {
    defineLocaless({ ...baseOptions, components: { page: TitleProbe as any } });

    render(LocalessDocument, { document: { id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Hello' } } as any });

    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('passes document.locale to the component', () => {
    defineLocaless({ ...baseOptions, components: { page: LocaleProbe as any } });

    render(LocalessDocument, { document: { id: 'c1', locale: 'de', data: { _schema: 'page', title: 'Hello' } } as any });

    expect(screen.getByText('Hello (de)')).toBeInTheDocument();
  });

  it('re-renders with the edits of its own document', async () => {
    defineLocaless({ ...baseOptions, components: { page: TitleProbe as any } });
    const spy = vi.spyOn(state, 'localessSyncOnDocument');

    render(LocalessDocument, { document: { id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Hello' } } as any });
    expect(screen.getByText('Hello')).toBeInTheDocument();

    // Subscribed to its own document only; filtering by id is covered by the sync controller's tests.
    const [documentId, callback] = spy.mock.calls[0];
    expect(documentId).toBe('c1');
    const data = { _schema: 'page', title: 'Updated' };
    callback(data as any, { type: 'input', documentId: 'c1', data });
    await tick();

    expect(screen.getByText('Updated')).toBeInTheDocument();
  });

  it('renders the links, references and assets sent with an edit, and keeps them for an edit without them', async () => {
    defineLocaless({ ...baseOptions, components: { page: MapsProbe as any } });
    const spy = vi.spyOn(state, 'localessSyncOnDocument');
    const { rerender } = render(LocalessDocument, {
      document: { id: 'c1', data: { _schema: 'page', title: 'Hello' }, ...maps('old') } as any,
    });
    expect(screen.getByText('Hello | old-link | old-reference | old-asset')).toBeInTheDocument();
    const send = async (title: string, rest: object = {}) => {
      const data = { _schema: 'page', title };
      spy.mock.calls[0][1](data as any, { type: 'input', documentId: 'c1', data, ...rest });
      await tick();
    };

    await send('First', maps('new'));
    expect(screen.getByText('First | new-link | new-reference | new-asset')).toBeInTheDocument();

    await send('Second');
    expect(screen.getByText('Second | new-link | new-reference | new-asset')).toBeInTheDocument();
    expect(spy, 'subscriptions').toHaveBeenCalledTimes(1);

    await rerender({ document: { id: 'c2', data: { _schema: 'page', title: 'Other' }, ...maps('other') } as any });
    expect(screen.getByText('Other | other-link | other-reference | other-asset')).toBeInTheDocument();
  });

  it('removes its sync subscription on unmount', () => {
    defineLocaless({ ...baseOptions, components: { page: TitleProbe as any } });
    const unsubscribe = vi.fn();
    vi.spyOn(state, 'localessSyncOnDocument').mockReturnValue(unsubscribe);

    const { unmount } = render(LocalessDocument, {
      document: { _id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Hello' } } as any,
    });
    unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('re-renders with the new content when the document prop changes (e.g. client-side navigation to a new slug)', async () => {
    defineLocaless({ ...baseOptions, components: { page: TitleProbe as any } });

    const { rerender } = render(LocalessDocument, {
      document: { _id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Home' } } as any,
    });
    expect(screen.getByText('Home')).toBeInTheDocument();

    await rerender({ document: { id: 'c2', _schema: 'page', data: { _schema: 'page', title: 'About' } } as any });

    expect(screen.getByText('About')).toBeInTheDocument();
  });

  it('renders an inline error when document.data is missing', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(LocalessDocument, { document: { id: 'c1', _schema: 'page' } as any });

    expect(screen.getByText(/document\.data/)).toBeInTheDocument();
  });
});
