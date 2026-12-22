import type { LocalessClientOptions } from '@localess/client';
import type { Component } from 'svelte';

export type LocalessSvelteInitOptions = LocalessClientOptions & {
  components?: Record<string, Component<any>>;
  /**
   * What a block renders when its schema has no component in `components`, such as a schema added in Localess
   * after the app was built:
   *
   * - **a component**: that component, with the same props as a schema component (`data`, `links`, `references`,
   *   `assets` and `locale`);
   * - **`false`**: nothing, and no warning is logged;
   * - **not set**: a message naming the schema, also logged as a warning.
   */
  fallbackComponent?: Component<any> | false;
  enableSync?: boolean;
};
