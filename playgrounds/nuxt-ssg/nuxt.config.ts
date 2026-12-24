import tailwindcss from '@tailwindcss/vite';
import { localessClient } from '@localess/vue';

import { LOCALES, SPACE_DEFAULT_LOCALE } from './shared/utils/locales';

// A build of its own for the site editors open in the Visual Editor: with LOCALESS_PREVIEW=true it prerenders drafts.
const preview = process.env.LOCALESS_PREVIEW === 'true';

const LOCALESS = {
  origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: 'e2e-space', // Replace it for your spaceId
  // Read at build time only: `nuxt generate` runs server/api/content.ts while it prerenders, and no server is deployed.
  token: process.env.LOCALESS_API_TOKEN || 'prv_E2ePreviewToken00000000000000000000000', // Drafts need a Preview token
  version: preview ? ('draft' as const) : undefined,
  cacheTTL: preview ? (false as const) : 300, // No cache in preview, so with `npm run dev` a reload shows what was just saved.
};

/**
 * Every page to prerender: each published document (in preview, each draft) under each locale, and `/`, which redirects to
 * the default one. The catch-all page has no fixed set of paths, and the crawler only finds pages something links to.
 */
async function prerenderRoutes(): Promise<string[]> {
  const client = localessClient(LOCALESS);
  const links = await client.getLinks({ kind: 'document' });
  const slugs = new Set(['home', ...Object.values(links).map(link => link.fullSlug)]);
  const routes = new Set<string>(['/']);
  for (const locale of LOCALES) {
    routes.add(`/${locale.id}`);
    for (const slug of slugs) routes.add(`/${locale.id}/${slug}`);
  }
  return Array.from(routes);
}

export default defineNuxtConfig({
  compatibilityDate: '2026-08-24',
  future: { compatibilityVersion: 4 },
  // Nuxt resolves `css` entries as module ids relative to srcDir (`app/`), not to
  // this file — so `~/app.css`, not `./app/app.css`.
  css: ['~/app.css'],
  modules: ['@localess/nuxt'],
  localess: {
    ...LOCALESS,
    // Components are registered from this folder: Page.vue serves the schema Page.
    componentsDir: '~/components/localess',
    // A schema whose name no file takes, or that shares a component: paths are relative to componentsDir.
    components: {
      fieldsplain: 'Fields.vue',
      fieldsi18n: 'Fields.vue',
      cardplain: 'Card.vue',
      nestedpage: 'Level.vue',
      level1: 'Level.vue',
      level2: 'Level.vue',
      level3: 'Level.vue',
      level4: 'Level.vue',
      level5: 'Level.vue',
      targetref: 'Target.vue',
    },
    // Live editing in the Visual Editor, which works on a static build too: the browser applies the edits. It does nothing outside an
    // iframe. For a real site, build twice instead: the public site with sync off, a preview build for the editor with it on.
    enableSync: true,
    debug: true,
  },
  // The pages are listed in the hook below: following links would fetch the links of fields/edge-cases, which go nowhere.
  // Every page is under a locale: `/` goes to the space's default one.
  routeRules: { '/': { redirect: `/${SPACE_DEFAULT_LOCALE}` } },
  nitro: { prerender: { crawlLinks: false } },
  hooks: {
    async 'prerender:routes'({ routes }) {
      for (const route of await prerenderRoutes()) routes.add(route);
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
