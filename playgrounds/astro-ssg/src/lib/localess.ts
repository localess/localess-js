import { localessClient } from '@localess/astro';
import { LOCALESS_API_TOKEN } from 'astro:env/server';
import { space } from '@/shared/utils/space.ts';

/** Fetches the content, while the site is built. Astro refuses to bundle a file that imports `astro:env/server` for the browser, so the token is in no file of the site. */
export const client = localessClient({
  ...space,
  token: LOCALESS_API_TOKEN,
});
