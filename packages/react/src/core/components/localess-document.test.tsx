import { act, cleanup, render, screen } from '@testing-library/react';
import type { Mock } from 'vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { localessInit } from '../client.js';
import { LocalessDocument } from './localess-document.js';

vi.mock('../client.js', async importOriginal => {
  const actual = await importOriginal<typeof import('../client.js')>();
  return { ...actual, localessSyncOnDocument: vi.fn() };
});

import { localessSyncOnDocument } from '../client.js';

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

/** What the sync controller calls a subscriber with: the edited data, and the event. */
const edit = (data: unknown, rest: object = {}) => [data, { type: 'input', documentId: 'c1', data, ...rest }] as const;

describe('LocalessDocument', () => {
  afterEach(() => {
    cleanup();
    (localessSyncOnDocument as Mock).mockClear();
  });

  it('renders the registered component using document.data', () => {
    localessInit({ ...baseOptions, components: { page: Page } });

    render(<LocalessDocument document={{ id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Hello' } } as any} />);

    expect(screen.getByText('Hello')).toBeDefined();
  });

  it('passes document.locale to the component', () => {
    localessInit({ ...baseOptions, components: { page: DatedPage } });

    render(<LocalessDocument document={{ id: 'c1', locale: 'de', data: { _schema: 'page', title: 'Hello' } } as any} />);

    expect(screen.getByText('Hello (de)')).toBeDefined();
  });

  it('re-renders with the edits of its own document', () => {
    localessInit({ ...baseOptions, components: { page: Page } });

    render(<LocalessDocument document={{ id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Hello' } } as any} />);
    expect(screen.getByText('Hello')).toBeDefined();

    // Subscribed to its own document only; filtering by id is covered by the sync controller's tests.
    const [documentId, syncCallback] = (localessSyncOnDocument as Mock).mock.calls[0];
    expect(documentId).toBe('c1');
    act(() => {
      syncCallback(...edit({ _schema: 'page', title: 'Updated' }));
    });

    expect(screen.getByText('Updated')).toBeDefined();
  });

  it('renders the links, references and assets sent with an edit, and keeps them for an edit without them', () => {
    localessInit({ ...baseOptions, components: { page: LinkedPage } });

    render(<LocalessDocument document={{ id: 'c1', data: { _schema: 'page', title: 'Hello' }, ...maps('old') } as any} />);
    expect(screen.getByText('Hello | old-link | old-reference | old-asset')).toBeDefined();
    const [, syncCallback] = (localessSyncOnDocument as Mock).mock.calls[0];

    act(() => syncCallback(...edit({ _schema: 'page', title: 'First' }, maps('new'))));
    expect(screen.getByText('First | new-link | new-reference | new-asset')).toBeDefined();

    act(() => syncCallback(...edit({ _schema: 'page', title: 'Second' })));
    expect(screen.getByText('Second | new-link | new-reference | new-asset')).toBeDefined();
  });

  it('renders the new document when it is given another one, as a router does on navigation', () => {
    localessInit({ ...baseOptions, components: { page: Page } });

    const { rerender } = render(
      <LocalessDocument document={{ id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'First' } } as any} />
    );
    rerender(<LocalessDocument document={{ id: 'c2', _schema: 'page', data: { _schema: 'page', title: 'Second' } } as any} />);

    expect(screen.getByText('Second')).toBeDefined();
    expect(screen.queryByText('First')).toBeNull();
  });

  it('drops the edits of a document it is no longer given, and applies those of the new one', () => {
    localessInit({ ...baseOptions, components: { page: Page } });

    const { rerender } = render(
      <LocalessDocument document={{ id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'First' } } as any} />
    );
    const [, firstCallback] = (localessSyncOnDocument as Mock).mock.calls[0];
    act(() => {
      firstCallback(...edit({ _schema: 'page', title: 'First, edited' }));
    });
    expect(screen.getByText('First, edited')).toBeDefined();

    rerender(<LocalessDocument document={{ id: 'c2', _schema: 'page', data: { _schema: 'page', title: 'Second' } } as any} />);
    expect(screen.getByText('Second')).toBeDefined();

    const [documentId, secondCallback] = (localessSyncOnDocument as Mock).mock.calls.at(-1)!;
    expect(documentId).toBe('c2');
    act(() => {
      secondCallback(...edit({ _schema: 'page', title: 'Second, edited' }));
    });
    expect(screen.getByText('Second, edited')).toBeDefined();
  });

  it('removes its sync subscription on unmount', () => {
    localessInit({ ...baseOptions, components: { page: Page } });
    const unsubscribe = vi.fn();
    (localessSyncOnDocument as Mock).mockReturnValueOnce(unsubscribe);

    const { unmount } = render(
      <LocalessDocument document={{ id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Hello' } } as any} />
    );
    unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('renders an inline error when document.data is missing', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<LocalessDocument document={{ id: 'c1', _schema: 'page' } as any} />);

    expect(screen.getByText(/document\.data/)).toBeDefined();
  });
});
