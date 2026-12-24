import { APP_ID, Component, effect, Injector, PLATFORM_ID, TransferState } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';

import { LOCALESS_CLIENT_CONFIG, LOCALESS_CONFIG } from '../localess.config';
import { LocalessApiError, LocalessNetworkError } from '../models';
import { LocalessAssetService } from './asset.service';
import { LocalessClientService } from './client.service';
import { LocalessContentService } from './content.service';
import { LocalessPageState } from './page-state.service';
import { LocalessTranslationService } from './translation.service';

@Component({ template: '' })
class PageStub {}

describe('LocalessPageState', () => {
  const contentKey = (slug: string, ...params: [string, unknown][]) => `ll:${JSON.stringify(['content', 'slug', slug, params])}`;
  const translationsKey = (locale: string) => `ll:${JSON.stringify(['translations', locale, []])}`;

  /** A page as Angular's server renders it: `TransferState.toJson()` escapes `<` and `/`. */
  function page(values: Record<string, unknown>, init?: ResponseInit): Response {
    const json = JSON.stringify(values).replace(/</g, '\\u003C').replace(/\//g, '\\u002F');
    const html = `<html><body><p id="ng-state">text</p><script id="ng-state" type="application/json">${json}</script></body></html>`;
    return new Response(html, { headers: { 'content-type': 'text/html' }, ...init });
  }

  function setup(pages: (url: string) => Response | Promise<Response>) {
    const fetch = vi.fn((url: string, _init?: RequestInit) => Promise.resolve(pages(url)));
    vi.stubGlobal('fetch', fetch);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: PageStub }]),
        LocalessContentService,
        LocalessTranslationService,
        LocalessClientService,
        LocalessAssetService,
        LocalessPageState,
        { provide: APP_ID, useValue: 'ng' },
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: LOCALESS_CONFIG, useValue: { origin: 'https://cms.example.com', spaceId: 'space-1' } },
      ],
    });
    return {
      fetch,
      router: TestBed.inject(Router),
      content: TestBed.inject(LocalessContentService),
      translations: TestBed.inject(LocalessTranslationService),
    };
  }

  /** Runs `read` in a resolver of the navigation to `url`, as an app does. */
  async function readWhileNavigating<T>(router: Router, url: string, read: () => Promise<T>): Promise<T> {
    let result: Promise<T> | undefined;
    router.resetConfig([
      {
        path: '**',
        component: PageStub,
        resolve: {
          value: () => {
            result = read();
            return result.catch(() => undefined);
          },
        },
      },
    ]);
    await router.navigateByUrl(url);
    return result as Promise<T>;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads the content of the page being opened from that page, before the URL changes', async () => {
    const { fetch, router, content } = setup(() => page({ [contentKey('about', ['locale', 'de'])]: { id: 'c1', data: '</script> a/b' } }));

    const value = await readWhileNavigating(router, '/de/about?tab=1#team', () => content.contentBySlug('about', { locale: 'de' }));

    expect(value).toEqual({ id: 'c1', data: '</script> a/b' });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/de/about?tab=1');
  });

  it('requests a page once per navigation, for all that is read from it, during the navigation and after it', async () => {
    const { fetch, router, content, translations } = setup(() =>
      page({ [contentKey('home')]: { id: 'c1' }, [translationsKey('de')]: { hi: 'Hallo' } })
    );

    const first = await readWhileNavigating(router, '/de', () => content.contentBySlug('home'));
    expect(await translations.fetch('de')).toEqual({ hi: 'Hallo' });
    const again = await content.contentBySlug('home');

    expect(again).toEqual(first);
    expect(again, 'a copy, so changing one leaves the other').not.toBe(first);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('requests a page again on the next navigation to it', async () => {
    let version = 0;
    const { fetch, router, content } = setup(() => page({ [contentKey('home')]: { version: ++version }, [contentKey('b')]: {} }));

    await readWhileNavigating(router, '/a', () => content.contentBySlug('home'));
    await readWhileNavigating(router, '/b', () => content.contentBySlug('b'));
    const value = await readWhileNavigating(router, '/a', () => content.contentBySlug('home'));

    expect(value).toEqual({ version: 3 });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/a', '/b', '/a']);
  });

  it('gives each of two overlapping navigations its own page', async () => {
    let answerSlow: (response: Response) => void = () => undefined;
    const { router, content } = setup(url =>
      url === '/slow' ? new Promise<Response>(resolve => (answerSlow = resolve)) : page({ [contentKey('home')]: { from: url } })
    );
    const reads: Promise<unknown>[] = [];
    router.resetConfig([
      { path: '**', component: PageStub, resolve: { value: () => reads[reads.push(content.contentBySlug('home')) - 1] } },
    ]);

    const slow = router.navigateByUrl('/slow');
    await vi.waitFor(() => expect(reads).toHaveLength(1));
    await router.navigateByUrl('/fast');
    answerSlow(page({ [contentKey('home')]: { from: '/slow' } }));
    await slow;

    expect(await Promise.all(reads)).toEqual([{ from: '/slow' }, { from: '/fast' }]);
    expect(router.url).toBe('/fast');
  });

  it('prefers what TransferState holds, on the first page', async () => {
    const { fetch, content } = setup(() => page({}));
    TestBed.inject(TransferState).set(contentKey('home') as never, { id: 'hydrated' } as never);

    expect(await content.contentBySlug('home')).toEqual({ id: 'hydrated' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([404, 500])('rejects with a LocalessApiError of the page status %i when the page has no such content', async status => {
    const { router, content } = setup(() => page({}, { status }));

    const error = await readWhileNavigating(router, '/missing', () => content.contentBySlug('missing')).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(LocalessApiError);
    expect(error).toMatchObject({ status, url: '/missing' });
  });

  it('reads content of a page whose own status is an error, such as a 404 page made in Localess', async () => {
    const { router, content } = setup(() => page({ [contentKey('not-found')]: { id: 'c404' } }, { status: 404 }));

    expect(await readWhileNavigating(router, '/x', () => content.contentBySlug('not-found'))).toEqual({ id: 'c404' });
  });

  it('requests a page again after a server error', async () => {
    let status = 500;
    const { router, content } = setup(() => page(status === 200 ? { [contentKey('home')]: { id: 'c1' } } : {}, { status }));
    await readWhileNavigating(router, '/', () => content.contentBySlug('home')).catch(() => undefined);

    status = 200;

    expect(await content.contentBySlug('home')).toEqual({ id: 'c1' });
  });

  it.each([
    ['fetched it with other params', () => page({ [contentKey('home', ['locale', 'de'])]: {} })],
    ['was not rendered on the server', () => new Response('<html><body><app-root></app-root></body></html>')],
  ])('says what is missing, and what to do, when the page %s', async (_case, pages) => {
    const { router, content } = setup(pages);

    const read = readWhileNavigating(router, '/de', () => content.contentBySlug('home', { locale: 'de', resolveLink: true }));

    await expect(read).rejects.toThrow(
      /\/de does not hold \["content","slug","home",\[\["locale","de"\],\["resolveLink",true\]\]\].*route resolver.*`app\.config\.ts`, with a Public token/
    );
  });

  it('rejects with a LocalessNetworkError when the site cannot be reached', async () => {
    const { router, content } = setup(() => Promise.reject(new TypeError('Failed to fetch')));

    const error = await readWhileNavigating(router, '/de', () => content.contentBySlug('home')).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(LocalessNetworkError);
    expect(error).toMatchObject({ url: '/de', aborted: false });
  });

  it('rejects as aborted when the caller cancelled', async () => {
    const { content } = setup(() => page({ [contentKey('home')]: {} }));
    const controller = new AbortController();

    const read = content.contentBySlug('home', { signal: controller.signal });
    controller.abort();

    await expect(read).rejects.toMatchObject({ name: 'LocalessNetworkError', aborted: true });
  });

  it('does not make an effect that reads content depend on the router', async () => {
    const { router, content } = setup(() => page({ [contentKey('home')]: {} }));
    const run = vi.fn(() => void content.contentBySlug('home').catch(() => undefined));
    effect(run, { injector: TestBed.inject(Injector) });
    TestBed.tick();

    await router.navigateByUrl('/a');
    TestBed.tick();

    expect(run).toHaveBeenCalledTimes(1);
  });

  it('leaves the page alone when the browser has a client of its own', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: LOCALESS_CLIENT_CONFIG, useValue: { token: 'pub_token123' } }] });
    const { fetch, router, content } = setup(() => Response.json({ id: 'c1' }));

    await readWhileNavigating(router, '/de', () => content.contentBySlug('home'));

    expect(fetch.mock.calls.map(([url]) => String(url))).toEqual([
      expect.stringMatching(/^https:\/\/cms\.example\.com\/api\/cdn\/v1\/spaces\/space-1\/contents\/slugs\/home\?token=pub_token123/),
    ]);
  });
});
