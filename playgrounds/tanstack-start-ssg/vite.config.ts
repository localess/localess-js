import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { localessClient } from '@localess/react/ssr'
import { localess } from '@localess/react/vite'

import { LOCALES } from './src/shared/utils/locales'

// Static prerendering needs an explicit list of URLs for our dynamic `$` catch-all route — it
// has no fixed set of paths the way `src/routes/about.tsx` would. This needs a standalone
// client outside the `localessInit()`/`getLocalessClient()` singleton lifecycle, since this
// runs before any app graph exists — `localessClient` from `@localess/react/ssr` (never
// `@localess/client` directly, per that package's contributor rules). This only ever runs in
// this Node build script, never bundled, so the token used for this one build-time fetch never
// ships anywhere.
async function getPrerenderPaths(): Promise<string[]> {
  const client = localessClient({
    origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
    spaceId: 'e2e-space', // Replace it for your spaceId
    token: 'prv_E2ePreviewToken00000000000000000000000', // Replace it for your token — read only by this build script, never bundled
  })
  const links = await client.getLinks({ kind: 'document' })
  const slugs = new Set(['home', ...Object.values(links).map((link) => link.fullSlug)])

  const paths = new Set<string>(['/'])
  for (const locale of LOCALES) {
    paths.add(`/${locale.id}`)
    for (const slug of slugs) {
      paths.add(`/${locale.id}/${slug}`)
    }
  }
  return Array.from(paths)
}

export default defineConfig(async () => {
  const pages = await getPrerenderPaths()

  return {
    resolve: { tsconfigPaths: true },
    plugins: [
      devtools(),
      tailwindcss(),
      localess({
        origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
        spaceId: 'e2e-space', // Replace it for your spaceId
        token: 'pub_E2ePublicToken000000000000000000000000', // Replace it for your token: a public one, as it reaches the browser
        // Live editing in the Visual Editor, which works on a static build too: the browser applies the edits. It does nothing outside an
        // iframe. For a real site, build twice instead: the public site with sync off, a preview build for the editor with it on.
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
        // A block whose schema has no component renders nothing, instead of a message naming the schema.
        fallbackComponent: false,
      }),
      tanstackStart({
        prerender: {
          enabled: true,
          failOnError: true,
          // The pages are listed below: following links would fetch /not-found, and the links of fields/edge-cases.
          crawlLinks: false,
        },
        pages: pages.map((path) => ({ path })),
      }),
      viteReact(),
    ],
  }
})
