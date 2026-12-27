import { localessClient } from '@localess/astro';
import { LOCALESS_PREVIEW } from 'astro:env/server';
import { space } from '@/shared/utils/space.ts';

/** Fetches the content. Astro refuses to bundle a file that imports `astro:env/server` for the browser, so the token stays on the server. */
export const client = localessClient({
  ...space,
  token: 'prv_E2ePreviewToken00000000000000000000000', // Replace it for your token: drafts need a Preview token
  version: LOCALESS_PREVIEW ? 'draft' : undefined,
  cacheTTL: LOCALESS_PREVIEW ? false : 300, // No cache in preview, so a reload shows what was just saved.
});
