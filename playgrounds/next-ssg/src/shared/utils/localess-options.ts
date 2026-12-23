/** The space both sides read: the build's client in `localess.ts`, and the browser's `defineLocaless()` in `page-client.tsx`. No token: it is in the browser bundle. */
export const localessOptions = {
  origin: "http://127.0.0.1:4400", // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: "e2e-space", // Replace it for your spaceId
  debug: true,
}
