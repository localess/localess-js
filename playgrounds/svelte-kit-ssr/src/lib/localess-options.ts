/** The space this app reads: for the client that fetches, and for `defineLocaless()` in the root layout. No token: the layout runs in the browser too. */
export const localessOptions = {
  origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: 'e2e-space', // Replace it for your spaceId
  debug: true,
};
