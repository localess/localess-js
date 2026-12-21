import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { localess } from '@localess/react/vite'

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    tailwindcss(),
    localess({
      origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
      spaceId: 'e2e-space', // Replace it for your spaceId
      token: 'pub_E2ePublicToken000000000000000000000000', // Replace it for your token — shipped to the browser bundle too, see KNOWN GAP on localess()
      enableSync: true,
      debug: true,
      // Components are registered from this folder: page.tsx serves the schema Page.
      componentsDir: 'src/components/localess',
      // A schema whose name no file takes, or that shares a component: paths are relative to componentsDir.
      components: {
        fieldsplain: 'fields.tsx',
        fieldsi18n: 'fields.tsx',
        cardplain: 'card.tsx',
        nestedpage: 'level.tsx',
        level1: 'level.tsx',
        level2: 'level.tsx',
        level3: 'level.tsx',
        level4: 'level.tsx',
        level5: 'level.tsx',
        targetref: 'target.tsx',
      },
    }),
    tanstackStart(),
    viteReact(),
  ],
})

export default config
