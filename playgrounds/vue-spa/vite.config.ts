import { fileURLToPath, URL } from 'node:url';

import { localess } from '@localess/vue/vite';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    // Registers the components and calls defineLocaless(): src/main.ts imports it as virtual:localess. It takes no token: the
    // client that fetches is in src/localess.ts.
    localess({
      origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
      spaceId: 'e2e-space', // Replace it for your spaceId
      debug: true,
      // Live editing in the Visual Editor: the browser applies the edits. It does nothing outside an iframe. For a real site,
      // turn it on only in the deployment editors use.
      enableSync: true,
      // Components are registered from this folder: Page.vue serves the schema Page.
      componentsDir: 'src/components/localess',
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
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
