import { isPlatformServer } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, StateKey, TransferState } from '@angular/core';
import type { Content, ContentData, Links } from '@localess/model';

import type { ContentFetchParams, LinksFetchParams } from '../models';
import { LocalessClientService } from './client.service';
import { loadAndHydrate, stateKey } from './transfer-state';

@Injectable()
export class LocalessContentService {
  private readonly client = inject(LocalessClientService);
  private readonly transferState = inject(TransferState);
  private readonly platformId = inject(PLATFORM_ID);

  /**
   * Fetches content by slug, hydrating from `TransferState` on the browser when the server fetched
   * the same slug with the same params, and falling back to a direct client call otherwise (pure
   * client-side-rendered apps using a public token, or any client-side navigation after the
   * first hydration).
   */
  contentBySlug<T extends ContentData = ContentData>(slug: string, params?: ContentFetchParams): Promise<Content<T>> {
    return this.loadAndHydrate(stateKey<Content<T>>(['content', 'slug', slug], params), () =>
      this.client.getContentBySlug<T>(slug, params)
    );
  }

  /**
   * Fetches content by ID, with the same `TransferState` hydration behavior as {@link contentBySlug}.
   */
  contentById<T extends ContentData = ContentData>(id: string, params?: ContentFetchParams): Promise<Content<T>> {
    return this.loadAndHydrate(stateKey<Content<T>>(['content', 'id', id], params), () => this.client.getContentById<T>(id, params));
  }

  /**
   * Fetches the links map, with the same `TransferState` hydration behavior as {@link contentBySlug}.
   */
  links(params?: LinksFetchParams): Promise<Links> {
    return this.loadAndHydrate(stateKey<Links>(['links'], params), () => this.client.getLinks(params));
  }

  private loadAndHydrate<T>(key: StateKey<T>, load: () => Promise<T>): Promise<T> {
    return loadAndHydrate(this.transferState, isPlatformServer(this.platformId), key, load);
  }
}
