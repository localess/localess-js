import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
  compatibilityDate: '2026-08-24',
  // Every page renders in the browser: `nuxt generate` writes .output/public/200.html, an empty page, and the host answers every path
  // with it.
  ssr: false,
  future: { compatibilityVersion: 4 },
  // Nuxt resolves `css` entries as module ids relative to srcDir (`app/`), not to
  // this file — so `~/app.css`, not `./app/app.css`.
  css: ['~/app.css'],
  modules: ['@localess/nuxt'],
  // The browser reads Localess, with useBrowserClient(): use a Public token, which is in the page every visitor downloads.
  runtimeConfig: { public: { localessToken: 'pub_E2ePublicToken000000000000000000000000' } }, // Replace it for your Public token
  localess: {
    // No token: the module would keep it on the server, and this app has none.
    origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
    spaceId: 'e2e-space', // Replace it for your spaceId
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
    // Live editing in the Visual Editor: the browser applies the edits. It does nothing outside an iframe. For a real site, turn it
    // on only in the deployment editors use.
    enableSync: true,
    debug: true,
  },
  // One file serves every path: without this, Nuxt writes an empty page for each route it knows.
  hooks: {
    'prerender:routes'({ routes }) {
      routes.clear();
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
