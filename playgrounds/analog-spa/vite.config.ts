/// <reference types="vitest" />

import { fileURLToPath } from 'node:url';
import analog from '@analogjs/platform';
import angular from '@analogjs/vite-plugin-angular';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// Inside this monorepo `@localess/angular` resolves to the package source folder, whose
// built entry point lives in `dist/`. A published app installing from npm needs neither
// this alias nor the matching `paths` entry in tsconfig.json.
const localessAngular = fileURLToPath(new URL('../../packages/angular/dist', import.meta.url));

// https://vitejs.dev/config/
export default defineConfig(() => ({
  build: {
    target: ['es2020'],
  },
  resolve: {
    mainFields: ['module'],
    alias: {
      '@localess/angular': localessAngular,
    },
  },
  plugins: [
    // Every page renders in the browser: the build writes dist/index.html, and the host answers every path it has no file for
    // with it. Without a server, there is no nitro() plugin.
    analog({ ssr: false, prerender: { routes: [] } }),
    angular(),
    tailwindcss(),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['src/test-setup.ts'],
    include: ['**/*.spec.ts'],
    reporters: ['default'],
  },
}));
