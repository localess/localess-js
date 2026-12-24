import { inject, Injectable } from '@angular/core';
import type { Content, ContentData, Links } from '@localess/model';

import type { ContentFetchParams, LinksFetchParams } from '../models';
import { LocalessClientService } from './client.service';
import { injectLoader, stateKey } from './transfer-state';

/**
 * Fetches content and links. In an app with server rendering, the server fetches and the browser takes over its values:
 * on the first page from Angular's `TransferState`, and after a navigation from the next page's own HTML, so it needs no
 * token. A browser with a client of its own (`provideLocalessClient()` in `app.config.ts`) fetches with that instead.
 */
@Injectable()
export class LocalessContentService {
  private readonly client = inject(LocalessClientService);
  private readonly load = injectLoader();

  /**
   * Fetches content by its full slug. In a browser without a client, the server must have made the same call, with the same
   * params, for the page being opened.
   */
  contentBySlug<T extends ContentData = ContentData>(slug: string, params?: ContentFetchParams): Promise<Content<T>> {
    const key = stateKey<Content<T>>(['content', 'slug', slug], params);
    return this.load(key, () => this.client.getContentBySlug<T>(slug, params), params?.signal);
  }

  /**
   * Fetches content by ID, with the same hand-over from the server as {@link contentBySlug}.
   */
  contentById<T extends ContentData = ContentData>(id: string, params?: ContentFetchParams): Promise<Content<T>> {
    const key = stateKey<Content<T>>(['content', 'id', id], params);
    return this.load(key, () => this.client.getContentById<T>(id, params), params?.signal);
  }

  /**
   * Fetches the links map, with the same hand-over from the server as {@link contentBySlug}.
   */
  links(params?: LinksFetchParams): Promise<Links> {
    return this.load(stateKey<Links>(['links'], params), () => this.client.getLinks(params), params?.signal);
  }
}
