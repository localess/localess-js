import { localessClient } from '@localess/svelte';

/** The space this app reads. */
export const localessOptions = {
  origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: 'e2e-space', // Replace it for your spaceId
  debug: true,
};

/** Fetches the content in the browser, so its token is in the JavaScript every visitor downloads: use a Public token. */
export const client = localessClient({
  ...localessOptions,
  token: 'pub_E2ePublicToken000000000000000000000000', // Replace it for your Public token
});
