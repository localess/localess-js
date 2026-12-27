import { isPlatformServer } from '@angular/common';
import { inject, Injectable, NgZone, PendingTasks, PLATFORM_ID } from '@angular/core';
import { type LocalessClient, localessClient } from '@localess/client';
import type { AssetTransformParams, Content, ContentAsset, ContentData, Links, Translations } from '@localess/model';

import { LOCALESS_CLIENT_CONFIG, LOCALESS_CONFIG, LocalessClientConfig, LocalessConfig } from '../localess.config';
import type { ContentFetchParams, LinksFetchParams, TranslationFetchParams } from '../models';
import { LocalessAssetService } from './asset.service';

const NO_SERVER_CLIENT =
  '[Localess] There is no client to fetch with. Add `provideLocalessClient({ token })` to the providers of `app.config.server.ts`.';
const NO_BROWSER_CLIENT =
  '[Localess] `LocalessClientService` has no client to fetch with in the browser. `LocalessContentService` and ' +
  '`LocalessTranslationService` need none there: they read what the server fetched for the page. Only an app without server rendering or ' +
  'prerendering adds `provideLocalessClient({ token })` to the providers of `app.config.ts`, with a Public token (`pub_…`): visitors can ' +
  'read it.';

const serverClients = new WeakMap<LocalessConfig, WeakMap<LocalessClientConfig, LocalessClient>>();

function createClient(config: LocalessConfig, clientConfig: LocalessClientConfig): LocalessClient {
  return localessClient({ ...clientConfig, debug: clientConfig.debug ?? config.debug, origin: config.origin, spaceId: config.spaceId });
}

function serverClient(config: LocalessConfig, clientConfig: LocalessClientConfig): LocalessClient {
  const clients = serverClients.get(config) ?? new WeakMap<LocalessClientConfig, LocalessClient>();
  serverClients.set(config, clients);
  const client = clients.get(clientConfig) ?? createClient(config, clientConfig);
  clients.set(clientConfig, client);
  return client;
}

/**
 * The client that `provideLocalessClient()` configures, for the space of `provideLocaless()`. On the server, every
 * application rendered with the same calls shares one client, and so its cache, for the life of the process: Angular
 * bootstraps a new application for each request or prerendered page. In the browser each application has its own.
 *
 * Without `provideLocalessClient()` a fetch rejects, with an error that says where to add it. The asset methods need no client.
 *
 * Each fetch runs outside the Angular zone, so the timers the runtime's `fetch` keeps after a response do not hold
 * server rendering, and inside a `PendingTasks` task, so the application stays unstable until the fetch settles and its
 * caller has used the result.
 */
@Injectable()
export class LocalessClientService {
  private readonly ngZone = inject(NgZone);
  private readonly pendingTasks = inject(PendingTasks);
  private readonly assets = inject(LocalessAssetService);
  private readonly onServer = isPlatformServer(inject(PLATFORM_ID));
  private readonly client = this.provideClient(inject(LOCALESS_CONFIG), inject(LOCALESS_CLIENT_CONFIG, { optional: true }));

  getLinks(params?: LinksFetchParams): Promise<Links> {
    return this.run(client => client.getLinks(params));
  }

  getContentBySlug<T extends ContentData = ContentData>(slug: string, params?: ContentFetchParams): Promise<Content<T>> {
    return this.run(client => client.getContentBySlug<T>(slug, params));
  }

  getContentById<T extends ContentData = ContentData>(id: string, params?: ContentFetchParams): Promise<Content<T>> {
    return this.run(client => client.getContentById<T>(id, params));
  }

  getTranslations(locale: string, params?: TranslationFetchParams): Promise<Translations> {
    return this.run(client => client.getTranslations(locale, params));
  }

  assetLink(asset: ContentAsset | string | undefined, params?: AssetTransformParams): string {
    return this.assets.link(asset, params);
  }

  assetOriginalLink(asset: ContentAsset | string | undefined): string {
    return this.assets.originalLink(asset);
  }

  assetDownloadLink(asset: ContentAsset | string | undefined): string {
    return this.assets.downloadLink(asset);
  }

  private provideClient(config: LocalessConfig, clientConfig: LocalessClientConfig | null): LocalessClient | undefined {
    if (!clientConfig) return undefined;
    return this.onServer ? serverClient(config, clientConfig) : createClient(config, clientConfig);
  }

  private run<T>(call: (client: LocalessClient) => Promise<T>): Promise<T> {
    const client = this.client;
    if (!client) return Promise.reject(new Error(this.onServer ? NO_SERVER_CLIENT : NO_BROWSER_CLIENT));
    const removeTask = this.pendingTasks.add();
    const result = this.ngZone.runOutsideAngular(() => call(client));
    const release = () => setTimeout(removeTask);
    result.then(release, release);
    return result;
  }
}
