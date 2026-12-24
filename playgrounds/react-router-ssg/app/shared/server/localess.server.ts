import { localessClient } from "@localess/react/ssr";

// A build of its own for the site editors open in the Visual Editor: with LOCALESS_PREVIEW=true it prerenders drafts.
const preview = process.env.LOCALESS_PREVIEW === "true";

/** Fetches the content at build time. The `.server` in the file's name keeps it, and its token, out of the browser bundle. */
export const client = localessClient({
  origin: "http://127.0.0.1:4400", // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: "e2e-space", // Replace it for your spaceId
  token: "prv_E2ePreviewToken00000000000000000000000", // Replace it for your token: drafts need a Preview token
  version: preview ? "draft" : undefined,
  cacheTTL: preview ? false : 300, // No cache in preview, so with `npm run dev` a reload shows what was just saved.
  debug: true,
});
