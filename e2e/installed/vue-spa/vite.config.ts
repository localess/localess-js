import { localess } from '@localess/vue/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [vue(), localess({ componentsDir: 'src/components/localess' })],
});
