import { InjectionToken } from '@angular/core';

import type { EventToAppOf, LocalessClientOptions } from './models';

/** How `provideLocaless()` sets up rendering. It holds no token: `provideLocalessClient()` takes it. */
export type LocalessConfig = {
  /**
   * A fully qualified domain name with protocol (http/https) and port.
   *
   * Example: https://my-localess.web.app
   */
  origin: string;
  /**
   * Localess space ID, can be found in the Localess Space settings
   */
  spaceId: string;
  /**
   * Enable debug mode, for the client of `provideLocalessClient()` too unless it sets its own `debug`
   */
  debug?: boolean;
  /**
   * Enable Visual Editor sync script load
   */
  enableSync?: boolean;
};

/**
 * How `provideLocalessClient()` fetches: the options of `localessClient()` but `origin` and `spaceId`, which it takes from
 * `provideLocaless()`.
 *
 * In `app.config.server.ts` the `token` never reaches the browser. In the `app.config.ts` of a browser-only app every visitor can
 * read it: use a Public token (`pub_…`) there. A Preview token (`prv_…`), which reads drafts, throws in the browser.
 */
export type LocalessClientConfig = Omit<LocalessClientOptions, 'origin' | 'spaceId'>;

export const LOCALESS_CONFIG = new InjectionToken<LocalessConfig>('LOCALESS_CONFIG', {
  providedIn: 'root',
  factory: () => defaultConfig,
});

export const defaultConfig: LocalessConfig = {
  origin: '',
  spaceId: '',
};

/** What `provideLocalessClient()` was given. Without it there is no client, and a fetch rejects. */
export const LOCALESS_CLIENT_CONFIG = new InjectionToken<LocalessClientConfig>('LOCALESS_CLIENT_CONFIG');

/**
 * Resolves once the Visual Editor sync script has loaded and `window.localess` is available.
 *
 * Defaults to an already-resolved promise so injecting this token is always safe even if
 * `enableSync` was never set. `provideLocaless` overrides it with the real load promise
 * when `enableSync: true`.
 */
export const LOCALESS_SYNC_READY = new InjectionToken<Promise<void>>('LOCALESS_SYNC_READY', {
  providedIn: 'root',
  factory: () => Promise.resolve(),
});

/**
 * The latest Visual Editor edit per document (`Content.id`), recorded by `provideLocaless` from the
 * moment the sync script loads. `LocalessSyncService.onDocument` replays it to a subscriber that
 * attaches later, so a late-mounted document still shows what the editor shows.
 *
 * @internal
 */
export const LOCALESS_LATEST_EDITS = new InjectionToken<Map<string, EventToAppOf<'change' | 'input'>>>('LOCALESS_LATEST_EDITS', {
  providedIn: 'root',
  factory: () => new Map(),
});
