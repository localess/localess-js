import { PLATFORM_ID, TransferState } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { LOCALESS_CLIENT_CONFIG } from '../localess.config';
import { LocalessClientService } from './client.service';
import { LocalessContentService } from './content.service';
import { LocalessPageState } from './page-state.service';

describe('LocalessContentService', () => {
  const answer = (target: string, params?: object) => Promise.resolve({ target, params });

  function createClient() {
    return {
      getContentBySlug: vi.fn(answer),
      getContentById: vi.fn(answer),
      getLinks: vi.fn((params?: object) => answer('links', params)),
    };
  }

  function createService(platformId: 'server' | 'browser', client = createClient(), transferState = new TransferState()) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        LocalessContentService,
        LocalessPageState,
        { provide: LOCALESS_CLIENT_CONFIG, useValue: { token: 'pub_token123' } },
        { provide: TransferState, useValue: transferState },
        { provide: PLATFORM_ID, useValue: platformId },
        { provide: LocalessClientService, useValue: client },
      ],
    });
    return { service: TestBed.inject(LocalessContentService), client, transferState };
  }

  function entries(transferState: TransferState): unknown[] {
    return Object.values(JSON.parse(transferState.toJson()));
  }

  it('fetches content on the server and writes it to TransferState', async () => {
    const { service, client, transferState } = createService('server');

    const value = await service.contentBySlug('home');

    expect(client.getContentBySlug).toHaveBeenCalledWith('home', undefined);
    expect(value).toEqual({ target: 'home' });
    expect(entries(transferState)).toEqual([{ target: 'home' }]);
  });

  it('keeps a value per locale when the server reads one slug in two locales', async () => {
    const { service, client, transferState } = createService('server');

    const de = await service.contentBySlug('home', { locale: 'de' });
    const fr = await service.contentBySlug('home', { locale: 'fr' });

    expect(client.getContentBySlug).toHaveBeenCalledTimes(2);
    expect(de).toEqual({ target: 'home', params: { locale: 'de' } });
    expect(fr).toEqual({ target: 'home', params: { locale: 'fr' } });
    expect(entries(transferState)).toHaveLength(2);
  });

  it('keeps the value for the browser when the server reads the same content twice', async () => {
    const server = createService('server');
    await server.service.contentBySlug('home', { locale: 'de' });
    await server.service.contentBySlug('home', { locale: 'de' });
    expect(entries(server.transferState)).toHaveLength(1);

    const browser = createService('browser', createClient(), server.transferState);
    const value = await browser.service.contentBySlug('home', { locale: 'de' });

    expect(browser.client.getContentBySlug).not.toHaveBeenCalled();
    expect(value).toEqual({ target: 'home', params: { locale: 'de' } });
  });

  it('hydrates once on the browser, for the same params in any order', async () => {
    const server = createService('server');
    await server.service.contentBySlug('home', { locale: 'de', resolveLink: true });

    const browser = createService('browser', createClient(), server.transferState);
    const hydrated = await browser.service.contentBySlug('home', { resolveLink: true, locale: 'de', version: undefined });
    await browser.service.contentBySlug('home', { locale: 'de', resolveLink: true });

    expect(hydrated).toEqual({ target: 'home', params: { locale: 'de', resolveLink: true } });
    expect(browser.client.getContentBySlug).toHaveBeenCalledTimes(1);
  });

  it('fetches on the browser when the server read the slug with other params', async () => {
    const server = createService('server');
    await server.service.contentBySlug('home', { locale: 'de' });

    const browser = createService('browser', createClient(), server.transferState);
    const value = await browser.service.contentBySlug('home', { locale: 'de', resolveLink: true });

    expect(browser.client.getContentBySlug).toHaveBeenCalledWith('home', { locale: 'de', resolveLink: true });
    expect(value).toEqual({ target: 'home', params: { locale: 'de', resolveLink: true } });
  });

  it('keys content by id and links by their params too', async () => {
    const { service, transferState } = createService('server');

    await service.contentById('c1', { locale: 'de' });
    await service.contentById('c1', { locale: 'fr' });
    await service.links({ kind: 'document' });
    await service.links({ kind: 'folder' });
    await service.contentBySlug('c1', { locale: 'de' });

    expect(entries(transferState)).toHaveLength(5);
  });

  it('leaves an abort signal out of the key, so the server and the browser agree', async () => {
    const server = createService('server');
    await server.service.contentBySlug('home', { locale: 'de' });

    const browser = createService('browser', createClient(), server.transferState);
    await browser.service.contentBySlug('home', { locale: 'de', signal: new AbortController().signal });

    expect(browser.client.getContentBySlug).not.toHaveBeenCalled();
  });

  it('falls back to calling the client on the browser when nothing was hydrated (pure CSR)', async () => {
    const { service, client } = createService('browser');

    const value = await service.contentBySlug('home');

    expect(client.getContentBySlug).toHaveBeenCalledWith('home', undefined);
    expect(value).toEqual({ target: 'home' });
  });
});
