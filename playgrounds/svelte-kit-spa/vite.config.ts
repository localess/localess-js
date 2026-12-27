import {localess} from '@localess/svelte/vite';
import adapter from '@sveltejs/adapter-static';
import {sveltekit} from '@sveltejs/kit/vite';
import {vitePreprocess} from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import {defineConfig} from 'vite';

export default defineConfig({
  plugins: [
    tailwindcss(),
    // Registers the components and calls defineLocaless(): src/routes/+layout.svelte imports it as virtual:localess. It takes
    // no token: the client that fetches is in src/lib/localess.ts.
    localess({
      origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
      spaceId: 'e2e-space', // Replace it for your spaceId
      debug: true,
      // Live editing in the Visual Editor: the browser applies the edits. It does nothing outside an iframe. For a real site,
      // turn it on only in the deployment editors use.
      enableSync: true,
      // Components are registered from this folder: Page.svelte serves the schema Page.
      componentsDir: 'src/lib/components/localess',
      // A schema whose name no file takes, or that shares a component: paths are relative to componentsDir.
      components: {
        fieldsplain: 'Fields.svelte',
        fieldsi18n: 'Fields.svelte',
        cardplain: 'Card.svelte',
        nestedpage: 'Level.svelte',
        level1: 'Level.svelte',
        level2: 'Level.svelte',
        level3: 'Level.svelte',
        level4: 'Level.svelte',
        level5: 'Level.svelte',
        targetref: 'Target.svelte',
      },
    }),
    sveltekit({
      preprocess: vitePreprocess(),
      // SPA mode: no page is prerendered, and the host answers every path with 200.html, which renders it in the browser.
      // SvelteKit advises against naming it index.html.
      adapter: adapter({pages: 'build', assets: 'build', fallback: '200.html', strict: true}),
    }),
  ],
});
