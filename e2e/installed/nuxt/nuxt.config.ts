export default defineNuxtConfig({
  compatibilityDate: '2026-08-24',
  modules: ['@localess/nuxt'],
  localess: {
    origin: process.env.LOCALESS_ORIGIN,
    spaceId: process.env.LOCALESS_SPACE_ID,
    token: process.env.LOCALESS_API_TOKEN,
    componentsDir: '~/components/localess',
    fallbackComponent: false,
  },
});
