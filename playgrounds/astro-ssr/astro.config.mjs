import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, envField } from 'astro/config';
import { localess } from '@localess/astro';
import { space } from './src/shared/utils/space.ts';

import react from '@astrojs/react';

export default defineConfig({
  // Every page is under a locale: `/` goes to the space's default locale (SPACE_DEFAULT_LOCALE in src/shared/utils/locales.ts).
  redirects: { '/': '/en' },
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  env: {
    schema: {
      // Set it to `true` for the deployment editors open in the Visual Editor: its server then shows drafts.
      LOCALESS_PREVIEW: envField.boolean({ context: 'server', access: 'secret', default: false }),
    },
  },
  integrations: [localess({
    ...space,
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
    fallbackComponent: 'Fallback',
  }), react()],
  vite: {
    plugins: [tailwindcss()],
  },
});