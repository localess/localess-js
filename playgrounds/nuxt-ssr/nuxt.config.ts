import tailwindcss from '@tailwindcss/vite';

import { SPACE_DEFAULT_LOCALE } from './shared/utils/locales';

export default defineNuxtConfig({
  compatibilityDate: '2026-08-24',
  future: { compatibilityVersion: 4 },
  // Nuxt resolves `css` entries as module ids relative to srcDir (`app/`), not to
  // this file — so `~/app.css`, not `./app/app.css`.
  css: ['~/app.css'],
  // Every page is under a locale: `/` goes to the space's default one.
  routeRules: { '/': { redirect: `/${SPACE_DEFAULT_LOCALE}` } },
  modules: ['@localess/nuxt'],
  localess: {
    origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
    spaceId: 'e2e-space', // Replace it for your spaceId
    // Stays on the server, read only by useLocalessServerClient().
    serverToken: process.env.LOCALESS_API_TOKEN || 'prv_E2ePreviewToken00000000000000000000000',
    // Published content is read. A preview deployment, the one editors open, starts the same build with NUXT_LOCALESS_VERSION=draft
    // and NUXT_LOCALESS_CACHE_TTL=false.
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
    // A block whose schema has no component renders this one. Without it, a message names the schema, as in nuxt-ssg.
    fallbackComponent: 'Fallback.vue',
    enableSync: true,
    debug: true,
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
