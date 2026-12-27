import { inject, Injectable } from '@angular/core';
import type { Translations } from '@localess/model';

import type { TranslationFetchParams } from '../models';
import { LocalessClientService } from './client.service';
import { injectLoader, stateKey } from './transfer-state';

@Injectable()
export class LocalessTranslationService {
  private readonly client = inject(LocalessClientService);
  private readonly load = injectLoader();

  /**
   * Fetches every translation of a locale, with the same hand-over from the server as
   * `LocalessContentService.contentBySlug()`.
   */
  fetch(locale: string, params?: TranslationFetchParams): Promise<Translations> {
    const key = stateKey<Translations>(['translations', locale], params);
    return this.load(key, () => this.client.getTranslations(locale, params), params?.signal);
  }
}
