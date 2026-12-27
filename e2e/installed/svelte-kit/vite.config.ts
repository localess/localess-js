import { localess } from '@localess/svelte/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'LOCALESS_');
  return {
    plugins: [
      localess({
        origin: env.LOCALESS_ORIGIN,
        spaceId: env.LOCALESS_SPACE_ID,
        componentsDir: 'src/lib/components/localess',
        fallbackComponent: false,
      }),
      sveltekit({ preprocess: vitePreprocess(), adapter: adapter() }),
    ],
  };
});
