import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as state from '../client.js';
import { localessInit } from '../client.js';
import { LocalessApiError } from '../models/index.js';
import { useLocalessContent } from './use-localess-content.js';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function document(id: string, title: string) {
  return { id, _schema: 'page', data: { title } };
}

describe('useLocalessContent', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localessInit({ origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123', cacheTTL: false, retry: false });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('is loading, then ready with the fetched content', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(document('c1', 'Hello'))));

    const { result } = renderHook(() => useLocalessContent('home'));

    expect(result.current).toEqual({ status: 'loading' });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.content?.data).toEqual({ title: 'Hello' });
    expect(result.current.error).toBeUndefined();
  });

  it('is not-found, with the LocalessApiError, when Localess answers 404', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ error: { code: 'NOT_FOUND' } }, 404)));

    const { result } = renderHook(() => useLocalessContent('missing'));

    await waitFor(() => expect(result.current.status).toBe('not-found'));
    expect(result.current.error).toBeInstanceOf(LocalessApiError);
    expect((result.current.error as LocalessApiError).status).toBe(404);
    expect(result.current.content).toBeUndefined();
  });

  it('is error, with what the client threw, when Localess is down', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ error: { code: 'UNAVAILABLE' } }, 503)));

    const { result } = renderHook(() => useLocalessContent('home'));

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBeInstanceOf(LocalessApiError);
    expect((result.current.error as LocalessApiError).status).toBe(503);
  });

  it('is error when the request never reaches Localess', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));

    const { result } = renderHook(() => useLocalessContent('home'));

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBeInstanceOf(Error);
  });

  it('is loading again when the slug changes, never showing the previous document', async () => {
    const pending = new Map<string, (response: Response) => void>();
    vi.mocked(fetch).mockImplementation(input => {
      const slug = String(input).includes('/slugs/about') ? 'about' : 'home';
      return new Promise<Response>(resolve => pending.set(slug, resolve));
    });

    const { rerender, result } = renderHook(({ slug }) => useLocalessContent(slug), { initialProps: { slug: 'home' } });
    await waitFor(() => expect(pending.has('home')).toBe(true));
    pending.get('home')!(jsonResponse(document('home', 'Home')));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    rerender({ slug: 'about' });

    expect(result.current).toEqual({ status: 'loading' });
    await waitFor(() => expect(pending.has('about')).toBe(true));
    pending.get('about')!(jsonResponse(document('about', 'About')));
    await waitFor(() => expect(result.current.content?.data).toEqual({ title: 'About' }));
  });

  it('is loading again when an option changes', async () => {
    vi.mocked(fetch).mockImplementation(input =>
      Promise.resolve(jsonResponse(document('home', String(input).includes('locale=de') ? 'Startseite' : 'Home')))
    );

    const { rerender, result } = renderHook(({ locale }) => useLocalessContent('home', { locale }), { initialProps: { locale: 'en' } });
    await waitFor(() => expect(result.current.content?.data).toEqual({ title: 'Home' }));

    rerender({ locale: 'de' });

    expect(result.current).toEqual({ status: 'loading' });
    await waitFor(() => expect(result.current.content?.data).toEqual({ title: 'Startseite' }));
  });

  it('keeps the latest slug when an earlier request fails last', async () => {
    const pending = new Map<string, (response: Response) => void>();
    vi.mocked(fetch).mockImplementation(input => {
      const slug = String(input).includes('/slugs/about') ? 'about' : 'home';
      return new Promise<Response>(resolve => pending.set(slug, resolve));
    });

    const { rerender, result } = renderHook(({ slug }) => useLocalessContent(slug), { initialProps: { slug: 'home' } });
    await waitFor(() => expect(pending.has('home')).toBe(true));
    rerender({ slug: 'about' });
    await waitFor(() => expect(pending.has('about')).toBe(true));

    pending.get('about')!(jsonResponse(document('about', 'About')));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    pending.get('home')!(jsonResponse({ error: { code: 'NOT_FOUND' } }, 404));
    await new Promise(resolve => setTimeout(resolve, 10));

    expect(result.current.content?.data).toEqual({ title: 'About' });
  });

  it('applies the edits of the fetched document, and unsubscribes on unmount', async () => {
    const fetched = { ...document('c1', 'Hello'), links: { old: { id: 'old' } }, references: {} };
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(fetched)));
    let subscription: { documentId: string; callback: (data: unknown, event: unknown) => void } | undefined;
    let active = 0;
    vi.spyOn(state, 'localessSyncOnDocument').mockImplementation((documentId, callback) => {
      subscription = { documentId, callback: callback as (data: unknown, event: unknown) => void };
      active++;
      return () => active--;
    });

    const { result, unmount } = renderHook(() => useLocalessContent('home'));
    await waitFor(() => expect(subscription).toBeDefined());
    expect(subscription!.documentId).toBe('c1');

    const edit = (sent: { data: unknown; links?: unknown; references?: unknown; assets?: unknown }) =>
      act(() => subscription!.callback(sent.data, { type: 'input', documentId: 'c1', ...sent }));
    const maps = { links: { l1: { id: 'l1' } }, references: { r1: { id: 'r1' } } };

    edit({ data: { title: 'Edited' }, ...maps, assets: { a1: { id: 'a1' } } });
    expect(result.current).toEqual({ status: 'ready', content: { ...fetched, data: { title: 'Edited' }, ...maps } });

    edit({ data: { title: 'Edited again' } });
    expect(result.current).toEqual({ status: 'ready', content: { ...fetched, data: { title: 'Edited again' }, ...maps } });

    unmount();
    expect(active).toBe(0);
  });

  it('subscribes to no edits for a document it could not fetch', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse({ error: { code: 'NOT_FOUND' } }, 404)));
    const subscribe = vi.spyOn(state, 'localessSyncOnDocument');

    const { result } = renderHook(() => useLocalessContent('missing'));
    await waitFor(() => expect(result.current.status).toBe('not-found'));

    expect(subscribe).not.toHaveBeenCalled();
  });
});
