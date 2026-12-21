import { isPlatformServer } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, TransferState } from '@angular/core';
import type { Translations } from '@localess/model';

import type { TranslationFetchParams } from '../models';
import { LocalessClientService } from './client.service';
import { loadAndHydrate, stateKey } from './transfer-state';

@Injectable()
export class LocalessTranslationService {
  private readonly client = inject(LocalessClientService);
  private readonly transferState = inject(TransferState);
  private readonly platformId = inject(PLATFORM_ID);

  /**
   * Retrieve all Translations by Localess for the given locale. In an SSR app the server's result reaches
   * the browser through `TransferState`, so hydration reads it once instead of fetching; later calls fetch.
   */
  fetch(locale: string, params?: TranslationFetchParams): Promise<Translations> {
    return loadAndHydrate(
      this.transferState,
      isPlatformServer(this.platformId),
      stateKey<Translations>(['translations', locale], params),
      () => this.client.getTranslations(locale, params)
    );
  }
}
