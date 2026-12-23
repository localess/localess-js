import { IMAGE_LOADER, ImageLoaderConfig } from '@angular/common';
import { ApplicationRef, EnvironmentProviders, inject, isDevMode, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';
import type { AssetTransformParams } from '@localess/model';

import { LOCALESS_COMPONENTS, LOCALESS_FALLBACK_COMPONENT, LocalessFeature } from './localess.components';
import {
  LOCALESS_CLIENT_CONFIG,
  LOCALESS_CONFIG,
  LOCALESS_LATEST_EDITS,
  LOCALESS_SYNC_READY,
  LocalessClientConfig,
  LocalessConfig,
} from './localess.config';
import type { EventToAppOf } from './models';
import { LocalessAssetService } from './services/asset.service';
import { LocalessClientService } from './services/client.service';
import { LocalessComponentResolver } from './services/component-resolver.service';
import { LocalessContentService } from './services/content.service';
import { LocalessPageState } from './services/page-state.service';
import { LocalessSyncService } from './services/sync.service';
import { LocalessTranslationService } from './services/translation.service';
import { buildAssetQueryString, isBrowser, isIframe, loadLocalessSync, localessTokenProblem, logLocalessConfig } from './utils';

/** The options of {@link provideLocaless}, which provides them as `LOCALESS_CONFIG`. */
export type LocalessOptions = LocalessConfig;

/** `ng build` prerenders in a worker thread per processor core, each of which would print the configuration again. */
function isWorkerThread(): boolean {
  const { process } = globalThis as { process?: { getBuiltinModule?: (id: string) => { isMainThread?: boolean } | undefined } };
  return process?.getBuiltinModule?.('node:worker_threads')?.isMainThread === false;
}

/**
 * Reads the configuration from the injector rather than from the options: in an SSR app `app.config.server.ts` overrides
 * part of what `app.config.ts` provides. Both initializers then print the same text, which appears once.
 */
function printConfig(): void {
  if (isWorkerThread()) return;
  const components = inject(LOCALESS_COMPONENTS, { optional: true });
  const fallback = inject(LOCALESS_FALLBACK_COMPONENT, { optional: true });
  logLocalessConfig({
    ...inject(LOCALESS_CONFIG),
    sdk: '@localess/angular',
    development: isDevMode(),
    components: { registered: Object.keys(components ?? {}).length },
    fallbackComponent: fallback ? fallback.name.replace(/^_/, '') || 'your component' : (fallback ?? undefined),
  });
}

/** From the injector too, so a client of `app.config.server.ts` that replaces the one of `app.config.ts` prints once. */
function printClientConfig(): void {
  const { origin, spaceId, debug } = inject(LOCALESS_CONFIG);
  const config = inject(LOCALESS_CLIENT_CONFIG);
  if (!origin || !spaceId) {
    throw new Error('[Localess] provideLocalessClient() takes `origin` and `spaceId` from provideLocaless(): add it to the providers too.');
  }
  if (isWorkerThread()) return;
  const { token, version, cacheTTL, cache, fetchInit } = config;
  logLocalessConfig({
    sdk: '@localess/angular',
    development: isDevMode(),
    origin,
    spaceId,
    token,
    version,
    cacheTTL,
    cache,
    fetchInit,
    debug: config.debug ?? debug,
  });
}

/**
 * Sets up rendering: the components, the space that asset URLs point to, and the Visual Editor. It takes no token, and
 * fetches nothing: add {@link provideLocalessClient} for that.
 *
 * In development it prints how it is configured, once; `debug: true` prints it in production too.
 *
 * @param options - The space, and whether to load the Visual Editor's sync script.
 * @param features - {@link withLocalessComponents}, to register the components.
 *
 * @example
 * ```ts
 * // app.config.ts
 * providers: [
 *   provideLocaless(
 *     { origin: 'https://my-localess.web.app', spaceId: 'YOUR_SPACE_ID', enableSync: true },
 *     withLocalessComponents({ page: PageComponent })
 *   ),
 *   provideLocalessClient({ token: 'pub_…' }),
 * ]
 * ```
 */
export function provideLocaless(options: LocalessOptions, ...features: LocalessFeature[]): EnvironmentProviders[] {
  if (options.origin === undefined || options.origin === '') {
    throw new Error("Localess Origin can't be empty");
  }
  if (options.spaceId === undefined || options.spaceId === '') {
    throw new Error("Localess Space ID can't be empty");
  }

  const config: LocalessConfig = {
    origin: options.origin,
    spaceId: options.spaceId,
    debug: options.debug,
    enableSync: options.enableSync,
  };
  // Must match the URLs @localess/client builds, which strip trailing slashes from the origin —
  // otherwise IMAGE_LOADER no longer recognises asset URLs and silently drops every transform.
  const origin = options.origin.replace(/\/+$/, '');
  // The second is the pre-5.0 path, still served as an alias: an `ngSrc` written with it keeps its transforms.
  const assetPathPrefixes = [
    `${origin}/api/cdn/v1/spaces/${options.spaceId}/assets/`,
    `${origin}/api/v1/spaces/${options.spaceId}/assets/`,
  ];

  let syncReady: Promise<void> = Promise.resolve();
  const latestEdits = new Map<string, EventToAppOf<'change' | 'input'>>();
  let appStable: (() => void) | undefined = undefined;
  if (options.enableSync) {
    if (options.debug) {
      console.log('[Localess] enableSync', options.enableSync);
    }
    // The script is loaded only once the application is stable, not immediately.
    //
    // The sync script pings the Visual Editor as soon as it runs, and hooks every
    // `[data-ll-id]` element it can see when the editor pongs back. Loading it eagerly races
    // the first render: `LocalessComponentDirective` awaits `LocalessComponentResolver`
    // before calling `createComponent`, so a lazily registered schema component destroys and
    // recreates its server-rendered DOM part-way through that handshake, and any element
    // recreated after the pong stayed unhooked. Waiting for stability moves the handshake
    // past the last render caused by bootstrap.
    const stable = new Promise<void>(resolve => {
      appStable = resolve;
    });
    syncReady = stable
      .then(() => loadLocalessSync(options.origin, { debug: options.debug, sdk: '@localess/angular' }))
      .catch(error => {
        console.error('[Localess] Failed to load sync script.', error);
      })
      .then(() => {
        // Registered before any LocalessSyncService subscriber attaches (they all wait on
        // syncReady), so the editor's connect-time state is never missed.
        if (!isBrowser() || !isIframe() || !window.localess) return;
        window.localess.onChange(event => {
          if (event.documentId) latestEdits.set(event.documentId, event);
        });
        // A new connection is followed by the editor's current state, so earlier edits no longer apply.
        window.localess.on('pong', () => latestEdits.clear());
      });
  }

  // Aliased to a const so it narrows inside the initializer closure below.
  const notifyAppStable = appStable;

  return [
    makeEnvironmentProviders([
      {
        provide: LOCALESS_CONFIG,
        useValue: config,
      },
      {
        provide: LOCALESS_SYNC_READY,
        useValue: syncReady,
      },
      {
        provide: LOCALESS_LATEST_EDITS,
        useValue: latestEdits,
      },
      {
        provide: IMAGE_LOADER,
        useValue: (imgConfig: ImageLoaderConfig) => {
          if (config.debug) {
            console.log('[Localess] ImageLoader', imgConfig);
          }
          if (!assetPathPrefixes.some(prefix => imgConfig.src.startsWith(prefix))) {
            return imgConfig.src;
          }
          // `loaderParams` is Angular's per-image channel (the `[loaderParams]` input) and
          // `callImageLoader` injects it into *every* call — including the width-less one that
          // builds the `src` attribute. Honouring it is what lets `ngSrc` reach `q`, `f`, `fit`
          // and `thumbnail`, which `llAsset` and `LocalessAssetService.link()` already support.
          const params: AssetTransformParams = { ...(imgConfig.loaderParams as AssetTransformParams | undefined) };
          // Angular's width wins over any `w` in loaderParams: srcset entries are per-width by
          // definition, and varying it is the entire purpose of the srcset call sites.
          if (imgConfig.width) {
            params.w = imgConfig.width;
          }
          // `imgConfig.height` is deliberately discarded. Angular derives it from the *declared*
          // aspect ratio, and sending both `w` and `h` switches the API from width-only scaling
          // (aspect preserved) to a `fit` crop — silently cropping whenever the declared ratio
          // differs from the source's. A caller who wants a box passes `h` via loaderParams.
          const query = buildAssetQueryString(params);
          return query ? `${imgConfig.src}?${query}` : imgConfig.src;
        },
      },
      LocalessClientService,
      LocalessPageState,
      LocalessAssetService,
      LocalessTranslationService,
      LocalessContentService,
      LocalessSyncService,
      LocalessComponentResolver,
      ...features.flatMap(feature => feature.ɵproviders),
    ]),
    provideAppInitializer(printConfig),
    ...(notifyAppStable
      ? [
          provideAppInitializer(() => {
            const appRef = inject(ApplicationRef);
            // Deliberately not returned: an initializer's promise blocks bootstrap, and the
            // application cannot become stable until bootstrap has finished, so returning
            // this would deadlock.
            void appRef.whenStable().then(notifyAppStable);
          }),
        ]
      : []),
  ];
}

/**
 * Provides the client that fetches content, links and translations, for `LocalessContentService`,
 * `LocalessTranslationService` and `LocalessClientService`. It needs {@link provideLocaless}, whose space it reads.
 *
 * In an app with server rendering, on request or at build time, call it in `app.config.server.ts`: the token stays on the
 * server, and the browser takes over what the server fetched. In a browser-only app, call it in `app.config.ts` with a Public
 * token: every visitor can read it there.
 *
 * It throws for a token that cannot work, and for a Preview token in the browser, unless
 * `dangerouslyAllowPreviewTokenInBrowser` is set. In development it prints how the client is configured, once: the token's type,
 * never its value; `debug: true` prints it in production too.
 *
 * @param options - The token, and how to fetch and cache.
 *
 * @example An app with server rendering
 * ```ts
 * // app.config.server.ts
 * providers: [
 *   provideServerRendering(withRoutes(serverRoutes)),
 *   provideLocalessClient({ token: process.env['LOCALESS_API_TOKEN']! }),
 * ]
 * ```
 */
export function provideLocalessClient(options: LocalessClientConfig): EnvironmentProviders[] {
  if (options.token === undefined || options.token === '') {
    throw new Error("Localess Token can't be empty");
  }
  const tokenProblem = localessTokenProblem(options.token, options);
  if (tokenProblem) {
    throw new Error(`[Localess] provideLocalessClient() "token": ${tokenProblem}`);
  }
  return [
    makeEnvironmentProviders([{ provide: LOCALESS_CLIENT_CONFIG, useValue: { ...options } }]),
    provideAppInitializer(printClientConfig),
  ];
}
