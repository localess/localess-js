import type { Config } from "@react-router/dev/config";
import { client } from "./app/shared/server/localess.server";
import { LOCALES } from "./app/shared/utils/locales";

// Static prerendering needs an explicit list of URLs for our dynamic `*` catch-all route — it has no fixed set of paths the way
// `app/routes/about.tsx` would.
async function getPrerenderPaths(): Promise<string[]> {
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
