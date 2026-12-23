import { localessClient } from '@localess/svelte';
import { localessOptions } from '#lib/localess-options.js';

/** Fetches the content, while prerendering. SvelteKit never bundles a `server` directory for the browser, so the token stays here. */
export const client = localessClient({
  ...localessOptions,
  token: 'prv_E2ePreviewToken00000000000000000000000', // Replace it for your token
});
