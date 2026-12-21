import adapter from '@sveltejs/adapter-static';
import {sveltekit} from '@sveltejs/kit/vite';
import {vitePreprocess} from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import {defineConfig} from 'vite';

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      preprocess: vitePreprocess(),
      adapter: adapter({pages: 'build', assets: 'build', strict: true}),
      // Prerender only the pages entries() lists: the mock's edge-case documents link to pages that do not exist.
      prerender: {crawl: false},
    }),
  ],
});
