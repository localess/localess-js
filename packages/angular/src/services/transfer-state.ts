import { makeStateKey, StateKey, TransferState } from '@angular/core';

export function stateKey<T>(target: string[], params: object | undefined): StateKey<T> {
  const entries = Object.entries(params ?? {})
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  return makeStateKey<T>(`ll:${JSON.stringify([...target, entries])}`);
}

export async function loadAndHydrate<T>(
  transferState: TransferState,
  onServer: boolean,
  key: StateKey<T>,
  load: () => Promise<T>
): Promise<T> {
  if (onServer) {
    const value = await load();
    transferState.set(key, value);
    return value;
  }
  if (transferState.hasKey(key)) {
    const value = transferState.get(key, undefined as unknown as T);
    transferState.remove(key);
    return value;
  }
  return load();
}
