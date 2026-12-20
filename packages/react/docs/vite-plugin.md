# Vite plugin: `@localess/react/vite`

For Vite-based server-rendering frameworks: TanStack Start, React Router v7 (framework mode) and Remix
Vite. The plugin builds the component registry from your files and generates one `localessInit()`
call that runs the same way in the server and the browser module graphs. Next.js is not Vite-based;
use `localessInit()` directly there.

## The token goes to the browser

The plugin's `token` is compiled into the browser bundle as well as the server one. There is no
secret/public split yet, so give it a Localess Public token (read-only, published content and
translations only), never a Preview token. A Public token cannot read drafts, so pages rendered
through the plugin show published content, with live edits on top inside the Visual Editor.

## Setup

```ts
// vite.config.ts
import { defineConfig, loadEnv } from 'vite';
import { localess } from '@localess/react/vite';

export default defineConfig(({ mode }) => {
  // Vite does not put .env values into process.env while it loads this file.
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      localess({
        origin: env.LOCALESS_ORIGIN,
        spaceId: env.LOCALESS_SPACE_ID,
        token: env.LOCALESS_PUBLIC_TOKEN,              // Public token: it reaches the browser
        enableSync: env.LOCALESS_PREVIEW === 'true',   // only on the deployment editors use
        componentsDir: 'src/components/localess',      // default: 'src'; React Router v7: 'app/components/localess'
        componentNaming: 'PascalCase',                 // optional: hero-banner.tsx serves schema 'HeroBanner'
        components: { HeroSection: './HeroOverride.tsx#HeroOverride' },  // optional
      }),
      // then your framework's plugin, e.g. tanstackStart()
    ],
  };
});
```

Import the generated init module once, in a module both the server and the browser load before any
page renders, which is the root route: `src/routes/__root.tsx` (TanStack Start) or `app/root.tsx`
(React Router v7):

```ts
// src/routes/__root.tsx or app/root.tsx
import 'virtual:localess-init';
```

After that, `getLocalessClient()` works anywhere, such as in a route loader:

```ts
import { getLocalessClient } from '@localess/react';
import type { Page } from '../.localess/localess';

const content = await getLocalessClient().getContentBySlug<Page>(slug, {
  locale,
  resolveLink: true,
  resolveReference: true,
});
```

For that import to type-check, add the plugin's ambient types to `tsconfig.json`:

```json
{ "compilerOptions": { "types": ["vite/client", "@localess/react/vite/virtual-modules"] } }
```

## A complete page route

One catch-all route serves every document. Both examples use `resolveLocaleAndSlug` from
[setup.md](setup.md#routing-cms-pages), render the client-side `LocalessDocument`, which applies live
edits in the browser, and give a missing slug the framework's 404.

TanStack Start. A route's loader also runs in the browser on client-side navigation; the server
function keeps the fetch on the server:

```tsx
// src/routes/$.tsx
import { createFileRoute, notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { getLocalessClient, LocalessApiError, LocalessDocument } from '@localess/react';
import type { Page } from '../../.localess/localess';
import { resolveLocaleAndSlug } from '../route'; // src/route.ts: the helper in setup.md, "Routing CMS pages"

const getPage = createServerFn({ method: 'GET' })
  .validator((data: { locale?: string; slug: string }) => data) // .inputValidator() is its deprecated alias
  .handler(async ({ data }) => {
    try {
      return await getLocalessClient().getContentBySlug<Page>(data.slug, {
        locale: data.locale,
        resolveLink: true,
        resolveReference: true,
      });
    } catch (error) {
      if (error instanceof LocalessApiError && error.status === 404) throw notFound();
      throw error;
    }
  });

export const Route = createFileRoute('/$')({
  loader: ({ params }) => getPage({ data: resolveLocaleAndSlug(params._splat?.split('/').filter(Boolean)) }),
  component: CatchAllPage,
});

function CatchAllPage() {
  const document = Route.useLoaderData();
  return <LocalessDocument document={document} />;
}
```

React Router v7, registered as `route('*', 'routes/catch-all.tsx')` and
`index('routes/catch-all.tsx')`, each with its own `id`. Its code lives in `app/`, so set `componentsDir`
under it (`'app/components/localess'`):

```tsx
// app/routes/catch-all.tsx
import { getLocalessClient, LocalessApiError, LocalessDocument } from '@localess/react';
import type { Page } from '../../.localess/localess';
import { resolveLocaleAndSlug } from '../route'; // app/route.ts: the helper in setup.md, "Routing CMS pages"
import type { Route } from './+types/catch-all';

export async function loader({ params }: Route.LoaderArgs) {
  const { locale, slug } = resolveLocaleAndSlug(params['*']?.split('/').filter(Boolean));
  try {
    const document = await getLocalessClient().getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true });
    return { document };
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) throw new Response('Not Found', { status: 404 });
    throw error;
  }
}

export default function CatchAllPage({ loaderData }: Route.ComponentProps) {
  return <LocalessDocument document={loaderData.document} />;
}
```

Both import `'virtual:localess-init'` once in the root route (above), so `getLocalessClient()` and
`LocalessDocument` find the client and the registry on the server and in the browser.

## Options (`LocalessOptions`)

| Option | Default | Meaning |
|---|---|---|
| `origin`, `spaceId`, `token` | required | Passed to `localessInit()`. `localess()` throws if one is missing. |
| `version`, `cacheTTL`, `debug`, `enableSync` | as in `localessInit()` | Passed to `localessInit()` unchanged. |
| `componentsDir` | `'src'` | Directory scanned for components. A folder that does not exist registers nothing, silently: every block then renders the fallback. React Router v7 keeps code in `app/`. |
| `components` | none | `Record<schemaName, path>`: explicit registrations, paths relative to `componentsDir`. |
| `componentNaming` | `'exact'` | How file names are matched to schema names (below). |

`localess()` returns two Vite plugins. They generate two virtual modules:

- `virtual:localess-components`: every `.tsx` / `.jsx` file under `componentsDir`, in subfolders too, is
  registered under its file name (`Page.tsx` → `'Page'`) with its default export, plus the
  `components` entries. Every such file counts, so keep helpers, tests and `index.tsx` files out of
  `componentsDir`. A `components` path ending in
  `#ExportName` imports that named export; a bare path imports the default export. On a key collision
  the `components` entry wins. `components` keys are used exactly as written, under any naming
  strategy.
- `virtual:localess-init`: imports `localessInit` from `@localess/react` and calls it with your options
  and that registry.

## `componentNaming`

Schema names and file names often follow different conventions. `componentNaming` normalizes both the
registry key and the incoming `data._schema` before comparing them.

| Strategy | `HeroBanner` / `hero-banner` / `hero_banner` become |
|---|---|
| `exact` (default) | unchanged: only an identical spelling matches |
| `camelCase` | `heroBanner` |
| `PascalCase` | `HeroBanner` |
| `kebab-case` | `hero-banner` |
| `snake_case` | `hero_banner` |
| `lowercase` | `herobanner` |

Every strategy except `exact` ignores case and separators, so they match the same names and differ only
in the key they produce: any of them serves schema `HeroBanner` from `hero-banner.tsx`. Localess schema
ids are usually PascalCase (`HeroBanner`), so `PascalCase` gives keys that read like them. Name
component files after your schemas (`HeroBanner.tsx`) and `exact` needs no configuration; use another
strategy when the conventions differ, such as files named `hero-banner.tsx`.

Under a strategy other than `exact`, two files that normalize to the same key collide: the SDK logs a
warning naming both and keeps the first.

It is an option of this plugin only, not of `localessInit()`: with a hand-written `components` map you
choose the keys, so use the schema names. The plugin accepts strategy names only, no custom function,
because it serializes its options into generated code. The `ComponentNamingStrategy` type lists them.

Prerendering with this plugin needs a second client in the config file; see
[prerendering.md](prerendering.md#prerendering-pages-two-clients-are-expected).
