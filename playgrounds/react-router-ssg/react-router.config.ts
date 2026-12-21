import type { Config } from "@react-router/dev/config";
import { localessClient } from "@localess/react/ssr";
import { LOCALES } from "./app/shared/utils/locales";

// Static prerendering needs an explicit list of URLs for our dynamic `*` catch-all route — it
// has no fixed set of paths the way `app/routes/about.tsx` would. This needs a standalone
// client outside the `localessInit()`/`getLocalessClient()` singleton lifecycle, since this
// runs before any app graph exists — `localessClient` from `@localess/react/ssr` (never
// `@localess/client` directly, per that package's contributor rules). This only ever runs in
// this Node build script, never bundled, so the token used for this one build-time fetch never
// ships anywhere.
async function getPrerenderPaths(): Promise<string[]> {
  const client = localessClient({
    origin: "http://127.0.0.1:4400", // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
    spaceId: "e2e-space", // Replace it for your spaceId
    token: "prv_E2ePreviewToken00000000000000000000000", // Replace it for your token — read only by this build script, never bundled
  });
  const links = await client.getLinks({ kind: "document" });
  const slugs = new Set(["home", ...Object.values(links).map(link => link.fullSlug)]);

  const paths = new Set<string>(["/"]);
  for (const locale of LOCALES) {
    paths.add(`/${locale.id}`);
    for (const slug of slugs) {
      paths.add(`/${locale.id}/${slug}`);
    }
  }
  return Array.from(paths);
}

export default {
  ssr: false,
  async prerender() {
    return getPrerenderPaths();
  },
} satisfies Config;
