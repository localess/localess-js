import { NgZone, PendingTasks, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { LOCALESS_CONFIG, LocalessConfig } from '../localess.config';
import { LocalessClientService } from './client.service';

describe('LocalessClientService', () => {
  const config: LocalessConfig = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' };

  function createService(useValue: LocalessConfig = config): LocalessClientService {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [LocalessClientService, { provide: LOCALESS_CONFIG, useValue }],
    });
    return TestBed.inject(LocalessClientService);
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds an asset link identical to a direct localessClient() call', () => {
    const service = createService();
    expect(service.assetLink('asset-1')).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1');
  });

  it('refuses a Preview token in the browser, unless dangerouslyAllowPreviewTokenInBrowser lets it run with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const preview = { ...config, token: 'prv_token123', version: 'draft' as const };

    expect(() => createService(preview).assetLink('asset-1')).toThrow(/Preview token/);
    expect(() => createService({ ...preview, dangerouslyAllowPreviewTokenInBrowser: true }).assetLink('asset-1')).not.toThrow();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^\[Localess\] ⚠ A Preview token/));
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

  describe('one client per process on the server', () => {
    function serviceOn(platformId: 'server' | 'browser', localessConfig: LocalessConfig): LocalessClientService {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          LocalessClientService,
          { provide: LOCALESS_CONFIG, useValue: localessConfig },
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

    it('shares one client, and its cache, between the server applications of one provideLocaless() call', async () => {
      const fetch = stubFetch();
      const shared = { ...config };

      await serviceOn('server', shared).getTranslations('en');
      await serviceOn('server', shared).getTranslations('en');

      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('gives each provideLocaless() call its own client on the server, even with the same values', async () => {
      const fetch = stubFetch();

      await serviceOn('server', { ...config }).getTranslations('en');
      await serviceOn('server', { ...config }).getTranslations('en');

      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('gives each browser application its own client', async () => {
      const fetch = stubFetch();
      const shared = { ...config };

      await serviceOn('browser', shared).getTranslations('en');
      await serviceOn('browser', shared).getTranslations('en');

      expect(fetch).toHaveBeenCalledTimes(2);
    });
  });
});
