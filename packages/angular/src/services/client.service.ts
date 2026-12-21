import { isPlatformServer } from '@angular/common';
import { inject, Injectable, NgZone, PendingTasks, PLATFORM_ID } from '@angular/core';
import { type LocalessClient, localessClient } from '@localess/client';
import type { AssetTransformParams, Content, ContentAsset, ContentData, Links, Translations } from '@localess/model';

import { LOCALESS_CONFIG, LocalessConfig } from '../localess.config';
import type { ContentFetchParams, LinksFetchParams, TranslationFetchParams } from '../models';

const serverClients = new WeakMap<LocalessConfig, LocalessClient>();

function createClient(config: LocalessConfig): LocalessClient {
  return localessClient({
    origin: config.origin,
    spaceId: config.spaceId,
    token: config.token,
    dangerouslyAllowPreviewTokenInBrowser: config.dangerouslyAllowPreviewTokenInBrowser,
    version: config.version,
    debug: config.debug,
    cacheTTL: config.cacheTTL,
  });
}

function serverClient(config: LocalessConfig): LocalessClient {
  let client = serverClients.get(config);
  if (!client) {
    client = createClient(config);
    serverClients.set(config, client);
  }
  return client;
}

/**
 * The `localessClient()` that `provideLocaless()` configures. On the server, every application rendered with the same
 * `provideLocaless()` call shares one client, and so its cache, for the life of the process: Angular bootstraps a new
 * application for each request or prerendered page. In the browser each application has its own.
 *
 * Each fetch runs outside the Angular zone, so the timers the runtime's `fetch` keeps after a response do not hold
 * server rendering, and inside a `PendingTasks` task, so the application stays unstable until the fetch settles and its
 * caller has used the result.
 */
@Injectable()
export class LocalessClientService {
  private readonly config = inject(LOCALESS_CONFIG);
  private readonly ngZone = inject(NgZone);
  private readonly pendingTasks = inject(PendingTasks);
  private readonly client = isPlatformServer(inject(PLATFORM_ID)) ? serverClient(this.config) : createClient(this.config);

  getLinks(params?: LinksFetchParams): Promise<Links> {
    return this.run(() => this.client.getLinks(params));
  }

  getContentBySlug<T extends ContentData = ContentData>(slug: string, params?: ContentFetchParams): Promise<Content<T>> {
    return this.run(() => this.client.getContentBySlug<T>(slug, params));
  }

  getContentById<T extends ContentData = ContentData>(id: string, params?: ContentFetchParams): Promise<Content<T>> {
    return this.run(() => this.client.getContentById<T>(id, params));
  }

  getTranslations(locale: string, params?: TranslationFetchParams): Promise<Translations> {
    return this.run(() => this.client.getTranslations(locale, params));
  }

  assetLink(asset: ContentAsset | string | undefined, params?: AssetTransformParams): string {
    return this.client.assetLink(asset, params);
  }

  assetOriginalLink(asset: ContentAsset | string | undefined): string {
    return this.client.assetOriginalLink(asset);
  }

  assetDownloadLink(asset: ContentAsset | string | undefined): string {
    return this.client.assetDownloadLink(asset);
  }

  private run<T>(call: () => Promise<T>): Promise<T> {
    const removeTask = this.pendingTasks.add();
    const result = this.ngZone.runOutsideAngular(call);
    const release = () => setTimeout(removeTask);
    result.then(release, release);
    return result;
  }
}
