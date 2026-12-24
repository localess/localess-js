import { PLATFORM_ID, TransferState } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { LOCALESS_CLIENT_CONFIG } from '../localess.config';
import { LocalessClientService } from './client.service';
import { LocalessPageState } from './page-state.service';
import { LocalessTranslationService } from './translation.service';

describe('LocalessTranslationService', () => {
  function createClient() {
    return { getTranslations: vi.fn((locale: string, params?: object) => Promise.resolve({ locale, ...params })) };
  }

  function createService(platformId: 'server' | 'browser', client = createClient(), transferState = new TransferState()) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        LocalessTranslationService,
        LocalessPageState,
        { provide: LOCALESS_CLIENT_CONFIG, useValue: { token: 'pub_token123' } },
        { provide: TransferState, useValue: transferState },
        { provide: PLATFORM_ID, useValue: platformId },
        { provide: LocalessClientService, useValue: client },
      ],
    });
    return { service: TestBed.inject(LocalessTranslationService), client, transferState };
  }

  function entries(transferState: TransferState): unknown[] {
    return Object.values(JSON.parse(transferState.toJson()));
  }

  it('delegates to LocalessClientService.getTranslations and forwards fetch params', async () => {
    const { service, client } = createService('browser');

    const result = await service.fetch('en', { version: 'draft' });

    expect(client.getTranslations).toHaveBeenCalledWith('en', { version: 'draft' });
    expect(result).toEqual({ locale: 'en', version: 'draft' });
  });

  it('fetches on the server and writes one value per locale to TransferState', async () => {
    const { service, client, transferState } = createService('server');

    await service.fetch('en');
    await service.fetch('de');

    expect(client.getTranslations).toHaveBeenCalledTimes(2);
    expect(entries(transferState)).toEqual([{ locale: 'en' }, { locale: 'de' }]);
  });

  it('hydrates once on the browser from what the server fetched', async () => {
    const server = createService('server');
    await server.service.fetch('de');

    const browser = createService('browser', createClient(), server.transferState);
    const hydrated = await browser.service.fetch('de');
    const fetched = await browser.service.fetch('de');

    expect(hydrated).toEqual({ locale: 'de' });
    expect(fetched).toEqual({ locale: 'de' });
    expect(browser.client.getTranslations).toHaveBeenCalledTimes(1);
    expect(entries(browser.transferState)).toEqual([]);
  });

  it('fetches on the browser for another locale or other params than the server read', async () => {
    const server = createService('server');
    await server.service.fetch('de');

    const browser = createService('browser', createClient(), server.transferState);
    await browser.service.fetch('fr');
    await browser.service.fetch('de', { version: 'draft' });

    expect(browser.client.getTranslations).toHaveBeenCalledTimes(2);
    expect(entries(browser.transferState)).toEqual([{ locale: 'de' }]);
  });

  it('keys the value by "translations", the locale and the params', async () => {
    const { service, transferState } = createService('server');

    await service.fetch('home');

    expect(Object.keys(JSON.parse(transferState.toJson()))).toEqual(['ll:["translations","home",[]]']);
  });
});
