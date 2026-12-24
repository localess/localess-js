import "server-only";
import {localessClient} from "@localess/react/ssr";
import {localessOptions} from "@/shared/utils/localess-options";

// A build of its own for the site editors open in the Visual Editor: with LOCALESS_PREVIEW=true it prerenders drafts.
const preview = process.env.LOCALESS_PREVIEW === "true";

/** Fetches the pages at build time. `server-only` fails the build if a Client Component imports this file, so the token is in no file of the site. */
export const client = localessClient({
  ...localessOptions,
  token: "prv_E2ePreviewToken00000000000000000000000", // Replace it for your token: drafts need a Preview token
  version: preview ? "draft" : undefined,
  cacheTTL: preview ? false : 300, // No cache in preview, so with `npm run dev` a reload shows what was just saved.
});
