import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { localess } from '@localess/astro';

import react from '@astrojs/react';

export default defineConfig({
  // Every page is under a locale: `/` goes to the space's default locale (SPACE_DEFAULT_LOCALE in src/shared/utils/locales.ts).
  redirects: { '/': '/en' },
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [localess({
    origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
    spaceId: 'e2e-space', // Replace it for your spaceId
    token: 'prv_E2ePreviewToken00000000000000000000000', // Replace it for your token — server-side only
    debug: true,
    livePreview: true,
    // Components are registered from this folder: Page.astro serves the schema Page.
    componentsDir: 'src/components/localess',
    // A schema whose name no file takes, or that shares a component: paths are relative to componentsDir.
    components: {
      fieldsplain: 'Fields',
      fieldsi18n: 'Fields',
      cardplain: 'Card',
      nestedpage: 'Level',
      level1: 'Level',
      level2: 'Level',
      level3: 'Level',
      level4: 'Level',
      level5: 'Level',
      targetref: 'Target',
    },
    // A block whose schema has no component renders this one. Without it, a message names the schema, as in astro-ssg.
    fallbackComponentPath: 'Fallback',
  }), react()],
  vite: {
    plugins: [tailwindcss()],
  },
});