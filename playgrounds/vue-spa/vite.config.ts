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
    localess({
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
