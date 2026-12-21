/**
 * The options both `localessInit()` calls share: the server's, which fetches at build time, and the browser's in
 * `page-client.tsx`. The token reaches the browser, so it must be a public one (read-only, published content and translations).
 */
export const localessOptions = {
  origin: "http://127.0.0.1:4400", // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: "e2e-space", // Replace it for your spaceId
  token: "pub_E2ePublicToken000000000000000000000000", // Replace it for your token: a public one, as it reaches the browser
  debug: true,
}
