import type { LocalessClientOptions } from '@localess/client';
import type { Component } from 'svelte';

export type LocalessSvelteInitOptions = LocalessClientOptions & {
  components?: Record<string, Component<any>>;
  /**
   * Component rendered for a block whose schema has no component in `components`, such as a schema added in
   * Localess after the app was built. It receives the same props as a schema component: `data`, `links`,
   * `references`, `assets` and `locale`. Without it, a message naming the schema is rendered and logged as a warning.
   */
  fallbackComponent?: Component<any>;
  enableSync?: boolean;
};
