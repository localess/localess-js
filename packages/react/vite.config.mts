import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';
import preserveDirectives from 'rollup-preserve-directives';

export default defineConfig({
  plugins: [
    react(),
    dts({
      include: ['src'],
      exclude: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
      copyDtsFiles: true,
    }),
  ],
  build: {
    lib: {
      entry: {
        index: resolve(import.meta.dirname, 'src/index.ts'),
        'ssr/index': resolve(import.meta.dirname, 'src/ssr/index.ts'),
        'rsc/index': resolve(import.meta.dirname, 'src/rsc/index.ts'),
        'vite/index': resolve(import.meta.dirname, 'src/vite/index.ts'),
      },
      formats: ['es'],
    },
    rolldownOptions: {
      external: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        '@localess/client',
        '@localess/live-preview',
        '@localess/model',
        '@localess/richtext',
        'next/cache.js',
        'vite',
        /^node:/,
      ],
      plugins: [preserveDirectives()],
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
