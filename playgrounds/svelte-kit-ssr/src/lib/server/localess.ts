import { localessClient } from '@localess/svelte';
import { LOCALESS_PREVIEW } from '$app/env/private';
import { localessOptions } from '#lib/localess-options.js';

/** Fetches the content. SvelteKit never bundles a `server` directory for the browser, so the token stays on the server. */
export const client = localessClient({
  ...localessOptions,
  token: 'prv_E2ePreviewToken00000000000000000000000', // Replace it for your token: drafts need a Preview token
  version: LOCALESS_PREVIEW ? 'draft' : undefined,
  cacheTTL: LOCALESS_PREVIEW ? false : 300, // No cache in preview, so a reload shows what was just saved.
});
