export * from './cache.js';
export * from './cache-tags.js';
export * from './client.js';
export * from './config-message.js';
export * from './token.js';
export * from './utils/index.js';
export type * from '@localess/model';

/*
 * Visual Editor support lives in `@localess/live-preview` (ADR 013). These re-exports keep existing imports working
 * until a future major. Each name has its own tag: TypeScript ignores one above the whole `export` statement.
 */
export type {
  /** @deprecated Import it from `@localess/live-preview`. */
  EventCallback,
  /** @deprecated Import it from `@localess/live-preview`. */
  EventToApp,
  /** @deprecated Import it from `@localess/live-preview`. */
  EventToAppOf,
  /** @deprecated Import it from `@localess/live-preview`. */
  EventToAppType,
  /** @deprecated Import it from `@localess/live-preview`. */
  LocalessSync,
} from '@localess/live-preview';
export {
  /** @deprecated Import it from `@localess/live-preview`. */
  isBrowser,
  /** @deprecated Import it from `@localess/live-preview`. */
  isIframe,
  /** @deprecated Import it from `@localess/live-preview`. */
  isServer,
  /** @deprecated Import it from `@localess/live-preview`. */
  loadLocalessSync,
  /** @deprecated Import it from `@localess/live-preview`. */
  localessEditable,
  /** @deprecated Import it from `@localess/live-preview`. */
  localessEditableField,
} from '@localess/live-preview';
