/**
 * The shared Localess demo space — replace with your own.
 *
 * Kept in its own module because the static playground's `vite.config.ts` imports it too,
 * to enumerate prerender routes at build time.
 */
export const LOCALESS_SPACE = {
  origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: 'e2e-space', // Replace it for your spaceId
};

/** In the browser too, where every visitor can read it: a Public token reads published content only. */
export const LOCALESS_PUBLIC_TOKEN = 'pub_E2ePublicToken000000000000000000000000'; // Replace it for your Public token
