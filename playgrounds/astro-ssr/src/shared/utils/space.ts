/** The space the site shows: `astro.config.mjs` renders its assets and live edits, `src/lib/localess.ts` fetches from it. */
export const space = {
  origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: 'e2e-space', // Replace it for your spaceId
};
