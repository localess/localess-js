import { isPlatformServer } from '@angular/common';
import { inject, makeStateKey, PLATFORM_ID, StateKey, TransferState } from '@angular/core';

import { LOCALESS_CLIENT_CONFIG } from '../localess.config';
import { LocalessPageState } from './page-state.service';

export function stateKey<T>(target: string[], params: object | undefined): StateKey<T> {
  const entries = Object.entries(params ?? {})
    .filter(([name, value]) => value !== undefined && name !== 'signal')
    .sort(([a], [b]) => (a < b ? -1 : 1));
  return makeStateKey<T>(`ll:${JSON.stringify([...target, entries])}`);
}

/**
 * Returns the function that loads a value where the app runs. On the server it fetches, and leaves the value in
 * `TransferState`. The browser takes that value once; after that it fetches with its own client, or, without one, reads the
 * value from the page it navigates to. Call it in an injection context.
 */
export function injectLoader(): <T>(key: StateKey<T>, fetch: () => Promise<T>, signal?: AbortSignal) => Promise<T> {
  const transferState = inject(TransferState);
  const onServer = isPlatformServer(inject(PLATFORM_ID));
  const hasClient = inject(LOCALESS_CLIENT_CONFIG, { optional: true }) !== null;
  const pageState = inject(LocalessPageState);

  return async <T>(key: StateKey<T>, fetch: () => Promise<T>, signal?: AbortSignal): Promise<T> => {
    if (onServer) {
      const value = await fetch();
      transferState.set(key, value);
      return value;
    }
    if (transferState.hasKey(key)) {
      const value = transferState.get(key, undefined as unknown as T);
      transferState.remove(key);
      return value;
    }
    return hasClient ? fetch() : pageState.read(key, signal);
  };
}
