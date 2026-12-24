import tailwindcss from '@tailwindcss/vite';
import { defineConfig, envField } from 'astro/config';
import { localess } from '@localess/astro';
import { space } from './src/shared/utils/space.ts';

import react from '@astrojs/react';

export default defineConfig({
  // Every page is under a locale: `/` goes to the space's default locale (SPACE_DEFAULT_LOCALE in src/shared/utils/locales.ts).
  redirects: { '/': '/en' },
  env: {
    schema: {
      // Read while the site is built. The default is the mock Localess API's: set your own with the variable.
      LOCALESS_API_TOKEN: envField.string({ context: 'server', access: 'secret', default: 'prv_E2ePreviewToken00000000000000000000000' }),
      // Set it to `true` for the build editors open in the Visual Editor: it then prerenders drafts.
      LOCALESS_PREVIEW: envField.boolean({ context: 'server', access: 'secret', default: false }),
    },
  },
  integrations: [localess({
    ...space,
    debug: true,
    // livePreview, which shows each edit as it is typed, needs output: 'server'. Under static output, enableSync loads the sync
    // script in the Visual Editor, so editors can select blocks, and reloads the page on a save; the page shows the prerendered
    // content until the next build. It does nothing outside an iframe.
    enableSync: true,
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
  }), react()],
  vite: {
    plugins: [tailwindcss()],
  },
});