/**
 * @localess/react/ssr
 *
 * Server-side rendering export — safe for SSR and Next.js static site generation (`output: 'export'`).
 * Does NOT include live Visual Editor editing or any browser-only utilities.
 * This is the smallest bundle of the three exports.
 *
 * Use this export when:
 * - Using Next.js with `output: 'export'` (static site generation)
 * - Server-side rendering where live editing is not required
 * - You want to minimise bundle size by excluding all sync/bridge code
 *
 * For the default SPA export use `@localess/react`.
 * For React Server Components with live editing use `@localess/react/rsc`.
 *
 * @example
 * ```ts
 * import { localessClient, defineLocaless, LocalessServerDocument } from '@localess/react/ssr';
 * ```
 *
 * `localessClient()` creates the client that fetches. It needs no `defineLocaless()`, so a build script, such as a
 * `vite.config.ts` or `react-router.config.ts` that lists the paths to prerender, uses it as well. Import it from
 * `@localess/react`, never from `@localess/client`.
 *
 * NOT available in this export:
 * - LocalessDocument   (requires 'use client')
 * - isSyncEnabled / localessSyncOn / localessSyncOnChange / localessSyncReady (not meaningful without live editing)
 */

export {
  defineLocaless,
  getComponent,
  getFallbackComponent,
  localessClient,
  resolveAsset,
  resolveAssetDownload,
  resolveAssetOriginal,
} from '../core/client.js';
export { LocalessRichText, type LocalessRichTextProps } from '../core/components/localess-rich-text.js';
export type * from '../core/models/index.js';
export { LocalessApiError, LocalessNetworkError } from '../core/models/index.js';
export {
  type LocalessReactRichTextAttributes,
  type LocalessReactRichTextComponentProps,
  type LocalessReactRichTextComponents,
  type LocalessReactRichTextOptions,
  renderRichText,
  sanitizeUrl,
} from '../core/richtext.js';
export * from '../core/utils/index.js';
export * from './localess-component.js';
export * from './localess-document.js';
export type * from '@localess/model';
