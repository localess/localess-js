/**
 * @localess/react/vite
 *
 * Vite plugin for Vite-based React SSR frameworks (TanStack Start, React
 * Router v7 framework mode, Remix Vite). Automates the `defineLocaless()`
 * calls of the server and the browser, and component auto-registration.
 *
 * @example
 * ```ts
 * import { localess } from '@localess/react/vite';
 * ```
 */
export type { LocalessOptions } from './localess.js';
export { localess } from './localess.js';
export type { LocalessInitOptions } from './vite-plugin-localess-init.js';
