import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import dts from 'vite-plugin-dts';

export default defineConfig({
  plugins: [
    vue(),
    dts({
      include: ['src'],
      exclude: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
      copyDtsFiles: true,
      beforeWriteFile: (filePath, content) => ({
        filePath,
        content: content.replace(/((?:from|import)\s*\(?\s*['"]\.{1,2}\/[^'"]+\.vue)(['"])/g, '$1.js$2'),
      }),
    }),
  ],
  build: {
    lib: {
      entry: {
        index: resolve(import.meta.dirname, 'src/index.ts'),
        'vite/index': resolve(import.meta.dirname, 'src/vite/index.ts'),
      },
      formats: ['es'],
    },
    rolldownOptions: {
      external: ['vue', '@localess/client', '@localess/live-preview', '@localess/model', '@localess/richtext', 'vite', /^node:/],
      output: {
        format: 'es',
        dir: 'dist',
        preserveModules: true,
        preserveModulesRoot: 'src',
        entryFileNames: '[name].js',
        chunkFileNames: '[name].js',
      },
    },
  },
});
