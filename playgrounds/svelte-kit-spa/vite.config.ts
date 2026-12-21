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
      // SPA mode: no page is prerendered, and the host answers every path with 200.html, which renders it in the browser.
      // SvelteKit advises against naming it index.html.
      adapter: adapter({pages: 'build', assets: 'build', fallback: '200.html', strict: true}),
    }),
  ],
});
