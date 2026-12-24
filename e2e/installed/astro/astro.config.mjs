import node from '@astrojs/node';
import { localess } from '@localess/astro';
import { defineConfig, envField } from 'astro/config';

import { space } from './src/lib/space.ts';

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  env: {
    schema: { LOCALESS_API_TOKEN: envField.string({ context: 'server', access: 'secret' }) },
  },
  integrations: [localess({ ...space, componentsDir: 'src/components/localess', fallbackComponent: false, livePreview: true })],
});
