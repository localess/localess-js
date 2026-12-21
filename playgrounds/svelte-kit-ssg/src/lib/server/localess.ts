import { localessClient } from '@localess/svelte';

/** The server's client: a `server` directory keeps its secret token out of the client bundle. */
export const client = localessClient({
  origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: 'e2e-space', // Replace it for your spaceId
  token: 'prv_E2ePreviewToken00000000000000000000000', // Replace it for your token — secret; SvelteKit never bundles a server directory for the browser
});
