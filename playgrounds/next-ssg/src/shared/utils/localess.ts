import "server-only";
import {localessClient} from "@localess/react/ssr";
import {localessOptions} from "@/shared/utils/localess-options";

/** Fetches the pages at build time. `server-only` fails the build if a Client Component imports this file, so the token is in no file of the site. */
export const client = localessClient({
  ...localessOptions,
  token: "prv_E2ePreviewToken00000000000000000000000", // Replace it for your token
});
