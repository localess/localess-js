import { NgZone, PendingTasks, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { LOCALESS_CLIENT_CONFIG, LOCALESS_CONFIG, LocalessClientConfig, LocalessConfig } from '../localess.config';
import { LocalessAssetService } from './asset.service';
import { LocalessClientService } from './client.service';

describe('LocalessClientService', () => {
  const config: LocalessConfig = { origin: 'https://cms.example.com', spaceId: 'space-1' };
  const clientConfig: LocalessClientConfig = { token: 'pub_token123' };

  function createService(client: LocalessClientConfig | null = clientConfig): LocalessClientService {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        LocalessClientService,
        LocalessAssetService,
        { provide: LOCALESS_CONFIG, useValue: config },
        client ? { provide: LOCALESS_CLIENT_CONFIG, useValue: client } : [],
      ],
    });
    return TestBed.inject(LocalessClientService);
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('builds an asset link identical to a direct localessClient() call', () => {
    const service = createService();
    expect(service.assetLink('asset-1')).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1');
  });

  it('takes a Preview token in the browser only with dangerouslyAllowPreviewTokenInBrowser', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(() => createService({ token: 'prv_token123', version: 'draft' })).toThrowError(/can't be used in the browser/);
    TestBed.resetTestingModule();
    expect(() => createService({ token: 'prv_token123', dangerouslyAllowPreviewTokenInBrowser: true })).not.toThrow();
    warn.mockRestore();
  });

  it('appends transform params to the asset link', () => {
    const service = createService();
    expect(service.assetLink('asset-1', { w: 800 })).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1?w=800');
  });

  describe('fetching', () => {
    function setup(response: () => Promise<Response>) {
      vi.stubGlobal('fetch', vi.fn(response));
      const service = createService();
      const order: string[] = [];
      const removeTask = vi.fn(() => order.push('task removed'));
      const pendingTasks = TestBed.inject(PendingTasks);
      vi.spyOn(pendingTasks, 'add').mockImplementation(() => removeTask);
      const ngZone = TestBed.inject(NgZone);
      vi.spyOn(ngZone, 'runOutsideAngular');
      return { service, order, removeTask, pendingTasks, ngZone };
    }

    const settle = () => new Promise(resolve => setTimeout(resolve, 0));

    it('fetches outside the Angular zone, in a pending task removed after the caller used the result', async () => {
      const { service, order, removeTask, pendingTasks, ngZone } = setup(() => Promise.resolve(Response.json({ hello: 'Hello' })));

      const translations = service.getTranslations('en').then(value => {
        order.push('caller');
        return value;
      });

      expect(pendingTasks.add).toHaveBeenCalledTimes(1);
      expect(ngZone.runOutsideAngular).toHaveBeenCalledTimes(1);
      expect(removeTask).not.toHaveBeenCalled();
      expect(await translations).toEqual({ hello: 'Hello' });
      await settle();
      expect(order).toEqual(['caller', 'task removed']);
    });

    it('removes the task when the fetch fails, and still rejects', async () => {
      const { service, removeTask } = setup(() => Promise.reject(new TypeError('fetch failed')));

      await expect(service.getLinks()).rejects.toThrow();
      await settle();

      expect(removeTask).toHaveBeenCalledTimes(1);
    });

    it('wraps every fetching method', async () => {
      const { service, pendingTasks, ngZone } = setup(() => Promise.resolve(Response.json({})));

      await service.getLinks();
      await service.getContentBySlug('home').catch(() => undefined);
      await service.getContentById('id-1').catch(() => undefined);
      await service.getTranslations('de');

      expect(pendingTasks.add).toHaveBeenCalledTimes(4);
      expect(ngZone.runOutsideAngular).toHaveBeenCalledTimes(4);
    });
  });

  describe('without provideLocalessClient()', () => {
    it('still builds asset links', () => {
      expect(createService(null).assetLink('asset-1')).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1');
    });

    it.each([
      ['browser', /in the browser.*`LocalessContentService`.*`app\.config\.ts`, with a Public token/],
      ['server', /`app\.config\.server\.ts`/],
    ])('rejects a fetch on the %s, and says where to add it', async (platformId, message) => {
      const fetch = vi.fn();
      vi.stubGlobal('fetch', fetch);
      TestBed.configureTestingModule({
        providers: [
          LocalessClientService,
          LocalessAssetService,
          { provide: LOCALESS_CONFIG, useValue: config },
          { provide: PLATFORM_ID, useValue: platformId },
        ],
      });

      await expect(TestBed.inject(LocalessClientService).getContentBySlug('home')).rejects.toThrow(message);
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  it('fetches from the space of provideLocaless() with the client options', async () => {
    const fetch = vi.fn((_url: string) => Promise.resolve(Response.json({})));

    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const client: LocalessClientConfig = { token: 'prv_token123', version: 'draft', dangerouslyAllowPreviewTokenInBrowser: true };

    await createService({ ...client, fetch: fetch as never }).getLinks();

    const url = String(fetch.mock.calls[0][0]);
    expect(url).toMatch(/^https:\/\/cms\.example\.com\/api\/cdn\/v1\/spaces\/space-1\/links\?token=prv_token123/);
    expect(url).toContain('version=draft');
  });

  describe('one client per process on the server', () => {
    function serviceOn(platformId: 'server' | 'browser', client: LocalessClientConfig, space = config): LocalessClientService {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          LocalessClientService,
          LocalessAssetService,
          { provide: LOCALESS_CONFIG, useValue: space },
          { provide: LOCALESS_CLIENT_CONFIG, useValue: client },
          { provide: PLATFORM_ID, useValue: platformId },
        ],
      });
      return TestBed.inject(LocalessClientService);
    }

    function stubFetch() {
      const fetch = vi.fn(() => Promise.resolve(Response.json({ hello: 'Hello' })));
      vi.stubGlobal('fetch', fetch);
      return fetch;
    }

    it('shares one client, and its cache, between the server applications of one provideLocalessClient() call', async () => {
      const fetch = stubFetch();
      const shared = { ...clientConfig };

      await serviceOn('server', shared).getTranslations('en');
      await serviceOn('server', shared).getTranslations('en');

      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('gives each provideLocalessClient() call its own client on the server, even with the same values', async () => {
      const fetch = stubFetch();

      await serviceOn('server', { ...clientConfig }).getTranslations('en');
      await serviceOn('server', { ...clientConfig }).getTranslations('en');

      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('gives each provideLocaless() call its own client on the server, with the same client options', async () => {
      const fetch = stubFetch();

      await serviceOn('server', clientConfig, { ...config }).getTranslations('en');
      await serviceOn('server', clientConfig, { ...config }).getTranslations('en');

      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('gives each browser application its own client', async () => {
      const fetch = stubFetch();
      const shared = { ...clientConfig };

      await serviceOn('browser', shared).getTranslations('en');
      await serviceOn('browser', shared).getTranslations('en');

      expect(fetch).toHaveBeenCalledTimes(2);
    });
  });
});
