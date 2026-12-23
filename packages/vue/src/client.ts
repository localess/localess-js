import { localessClient } from '@localess/client';
import type { Component } from 'vue';

export { localessClient };

import type { ContentData } from '@localess/model';

import { type EventToAppOf, type EventToAppType, type LocalessClient, type LocalessClientOptions } from './models/index.js';
import { createSyncController, logLocalessConfig } from './utils/index.js';

/**
 * Options of the `Localess` plugin: the client options, with `token` optional, plus the component registry and
 * Visual Editor sync.
 *
 * Without `token` the plugin registers the components and sync but creates no client, so `useLocaless()` throws:
 * for an app that fetches only on the server. With one, it must be a Public token, since it reaches the browser.
 */
export type LocalessVueInitOptions = Omit<LocalessClientOptions, 'token'> & {
  token?: string;
  components?: Record<string, Component>;
  /**
   * What a block renders when its schema has no component in `components`, such as a schema added in Localess
   * after the app was built:
   *
   * - **a component**: that component, with the same props as a schema component (`data`, `links`, `references`,
   *   `assets` and `locale`);
   * - **`false`**: nothing, and no warning is logged;
   * - **not set**: a message naming the schema, also logged as a warning.
   *
   * `@localess/nuxt` takes the path of the component's file instead of the component.
   */
  fallbackComponent?: Component | false;
  enableSync?: boolean;
};

/** `@localess/nuxt` sets it when it installs the plugin: it printed the configuration in the terminal. */
type WrapperOptions = { __configPrinted?: boolean };

let _client: LocalessClient | undefined = undefined;
let _initialized = false;
let _components: Record<string, Component> = {};
let _fallbackComponent: Component | false | undefined = undefined;
const _sync = createSyncController('@localess/vue');

function componentName(component: Component): string {
  const { displayName, name, __name } = component as { displayName?: string; name?: string; __name?: string };
  return displayName || name || __name || 'your component';
}

export function defineLocaless(options: LocalessVueInitOptions): LocalessClient | undefined {
  const { components, fallbackComponent, enableSync, token, __configPrinted, ...restOptions } = options as LocalessVueInitOptions &
    WrapperOptions;
  _initialized = true;
  _client = token ? localessClient({ ...restOptions, token }) : undefined;
  _components = components || {};
  _fallbackComponent = fallbackComponent;
  _sync.init(restOptions.origin, enableSync, restOptions.debug);
  if (!__configPrinted) {
    logLocalessConfig({
      ...restOptions,
      sdk: '@localess/vue',
      token,
      enableSync,
      components: { registered: Object.keys(_components).length },
      fallbackComponent: fallbackComponent && componentName(fallbackComponent),
    });
  }
  return _client;
}

export function missingClientMessage(caller: string): string {
  return _initialized
    ? `[Localess] ${caller} has no client: the Localess plugin was installed without a \`token\`. Fetch on the server, or give the plugin a Public token. For asset URLs use useLocalessAssets(): it needs no token.`
    : `[Localess] ${caller} found no client. Install the Localess plugin: app.use(Localess, { origin, spaceId, token, components }).`;
}

export function getLocalessClient(): LocalessClient {
  if (!_client) {
    throw new Error(missingClientMessage('getLocalessClient()'));
  }
  return _client;
}

export function getComponent(key: string): Component | undefined {
  return Object.hasOwn(_components, key) ? _components[key] : undefined;
}

export function getFallbackComponent(): Component | false | undefined {
  return _fallbackComponent;
}

export function isSyncEnabled(): boolean {
  return _sync.isEnabled();
}

/** Subscribes to Visual Editor sync event(s). Returns a function that removes the subscription. */
export function localessSyncOn<T extends EventToAppType>(event: T | T[], callback: (event: EventToAppOf<T>) => void): () => void {
  return _sync.on(event, callback);
}

/** Subscribes to `input` and `change`. Returns a function that removes the subscription. */
export function localessSyncOnChange(callback: (event: EventToAppOf<'change' | 'input'>) => void): () => void {
  return _sync.onChange(callback);
}

/**
 * Subscribes to the live edits (`input` and `change`) of one document, matched by its `Content.id`,
 * and calls `callback` with the edited content. Edits to other documents on the page are ignored.
 * Returns a function that removes the subscription.
 */
export function localessSyncOnDocument<T extends ContentData = ContentData>(
  documentId: string,
  callback: (data: T, event: EventToAppOf<'change' | 'input'>) => void
): () => void {
  return _sync.onDocument(documentId, callback);
}

/** @internal test-only helper to reset the component registry between test cases. */
export function setComponentsForTest(components: Record<string, Component>): void {
  _components = components;
}

/** @internal test-only helper to reset client/sync state between test cases. */
export function resetClientForTest(): void {
  _client = undefined;
  _initialized = false;
  _sync.init('', false);
}
