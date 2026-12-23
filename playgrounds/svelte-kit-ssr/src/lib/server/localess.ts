import { localessClient } from '@localess/svelte';
import { LOCALESS_PREVIEW } from '$app/env/private';

/** Fetches the content. SvelteKit never bundles a `server` directory for the browser, so the token stays on the server. */
export const client = localessClient({
  origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: 'e2e-space', // Replace it for your spaceId
  token: 'prv_E2ePreviewToken00000000000000000000000', // Replace it for your token: drafts need a Preview token
  version: LOCALESS_PREVIEW ? 'draft' : undefined,
  cacheTTL: LOCALESS_PREVIEW ? false : 300, // No cache in preview, so a reload shows what was just saved.
});
