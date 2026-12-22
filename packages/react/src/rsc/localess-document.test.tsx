import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const isSyncConfiguredMock = vi.fn(() => false);
vi.mock('../core/client.js', async importOriginal => {
  const actual = await importOriginal<typeof import('../core/client.js')>();
  return { ...actual, getOrigin: () => 'https://cms.example.com', isSyncConfigured: () => isSyncConfiguredMock() };
});

import { localessInit } from '../core/client.js';
import { clearLiveEdit, isLiveEditable, setLiveEdit } from './live-edit-cache.js';
import { LocalessDocument } from './localess-document.js';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' };

function Page({ data }: any) {
  return <p>{data.title}</p>;
}

function DatedPage({ data, locale }: any) {
  return <p>{`${data.title} (${locale})`}</p>;
}

function LinkedPage({ data, links, references, assets }: any) {
  return <p>{[data.title, links?.x?.slug, references?.x?.slug, assets?.x?.name].join(' | ')}</p>;
}

const maps = (name: string) => ({
  links: { x: { slug: `${name}-link` } },
  references: { x: { slug: `${name}-reference` } },
  assets: { x: { name: `${name}-asset` } },
});

describe('LocalessDocument (rsc, Server-Action-driven)', () => {
  afterEach(() => {
    cleanup();
    isSyncConfiguredMock.mockReturnValue(false);
    clearLiveEdit('doc-1');
  });

  it('renders using document.data when no live edit is cached', () => {
    localessInit({ ...baseOptions, components: { page: Page } });

    render(<LocalessDocument document={{ id: 'doc-1', data: { _schema: 'page', title: 'Hello' } } as any} />);

    expect(screen.getByText('Hello')).toBeDefined();
  });

  it('passes document.locale to the component', () => {
    localessInit({ ...baseOptions, components: { page: DatedPage } });

    render(<LocalessDocument document={{ id: 'doc-1', locale: 'de', data: { _schema: 'page', title: 'Hello' } } as any} />);

    expect(screen.getByText('Hello (de)')).toBeDefined();
  });

  it('renders using the cached live edit, overlaid over document.data, when one exists for this id', () => {
    isSyncConfiguredMock.mockReturnValue(true);
    localessInit({ ...baseOptions, components: { page: Page } });
    setLiveEdit('doc-1', { data: { _schema: 'page', title: 'Live Edited' } });

    render(<LocalessDocument document={{ id: 'doc-1', data: { _schema: 'page', title: 'Hello' } } as any} />);

    expect(screen.getByText('Live Edited')).toBeDefined();
    expect(isLiveEditable('doc-1')).toBe(true);
  });

  it('renders the links, references and assets sent with the edit, for those the document was fetched with', () => {
    isSyncConfiguredMock.mockReturnValue(true);
    localessInit({ ...baseOptions, components: { page: LinkedPage } });
    const data = { _schema: 'page', title: 'Hello' };
    const edit = { data: { _schema: 'page', title: 'Edited' }, ...maps('new') } as any;

    setLiveEdit('doc-1', edit);
    render(<LocalessDocument document={{ id: 'doc-1', data, ...maps('old') } as any} />);
    expect(screen.getByText('Edited | new-link | new-reference | new-asset')).toBeDefined();
    cleanup();

    setLiveEdit('doc-1', edit);
    render(<LocalessDocument document={{ id: 'doc-1', data } as any} />);
    expect(screen.getByText('Edited | | |', { exact: false })).toBeDefined();
  });

  it('ignores the live-edit cache and registers nothing when sync is not configured', () => {
    localessInit({ ...baseOptions, components: { page: Page } });
    setLiveEdit('doc-2', { data: { _schema: 'page', title: 'Live Edited' } });

    render(<LocalessDocument document={{ id: 'doc-2', data: { _schema: 'page', title: 'Hello' } } as any} />);

    expect(screen.queryByText('Live Edited')).toBeNull();
    expect(isLiveEditable('doc-2')).toBe(false);
    clearLiveEdit('doc-2');
  });

  it('consumes the cached live edit (one-shot) so a second render falls back to document.data', () => {
    localessInit({ ...baseOptions, components: { page: Page } });
    setLiveEdit('doc-1', { data: { _schema: 'page', title: 'Live Edited' } });

    render(<LocalessDocument document={{ id: 'doc-1', data: { _schema: 'page', title: 'Hello' } } as any} />);
    render(<LocalessDocument document={{ id: 'doc-1', data: { _schema: 'page', title: 'Hello' } } as any} />);

    expect(screen.getAllByText('Hello').length).toBeGreaterThan(0);
  });

  it('renders an inline error when document.data is missing', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<LocalessDocument document={{ id: 'doc-1' } as any} />);

    expect(screen.getByText(/document\.data/)).toBeDefined();
  });
});
