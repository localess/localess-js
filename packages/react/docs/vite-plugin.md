# Vite plugin: `@localess/react/vite`

For Vite-based server-rendering frameworks: TanStack Start, React Router v7 (framework mode) and Remix Vite. The plugin builds the component
registry from your files and generates one `localessInit()` call that runs the same way in the server and the browser module graphs. Next.js
is not Vite-based; use `localessInit()` directly there.

## The token goes to the browser

The plugin's `token` is compiled into the browser bundle as well as the server one. There is no secret/public split yet, so it must be a
Localess Public token (`pub_…`, read-only, published content and translations only): `localess()` throws, failing the build, for a Preview
token (`prv_…`), a Management token, a value from before Localess 5.0.0, or `version: 'draft'`. A Public token cannot read drafts, so pages
rendered through the plugin show published content, with live edits on top inside the Visual Editor.

A deployment that is not public, such as an internal preview site behind a login or a VPN, may need drafts in the browser.
`dangerouslyAllowPreviewTokenInBrowser: true` lets a Preview token be `token` there, with `version: 'draft'`: the build prints a warning,
and so does the browser console. Every visitor can still read the token in the bundle and use it to read every draft of the space, so never
set it on a public site.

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
        token: env.LOCALESS_PUBLIC_TOKEN, // Public token: it reaches the browser
        enableSync: env.LOCALESS_PREVIEW === 'true', // only on the deployment editors use
        componentsDir: 'src/components/localess', // React Router v7: 'app/components/localess'
        components: { HeroSection: 'overrides/Hero.tsx#HeroOverride' }, // optional
        fallbackComponent: 'Fallback.tsx', // optional
      }),
      // then your framework's plugin, e.g. tanstackStart()
    ],
  };
});
```

Import the generated init module once, in a module both the server and the browser load before any page renders, which is the root route:
`src/routes/__root.tsx` (TanStack Start) or `app/root.tsx` (React Router v7):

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

One catch-all route serves every document. Both examples use `resolveLocaleAndSlug` from [setup.md](setup.md#routing-cms-pages), render the
client-side `LocalessDocument`, which applies live edits in the browser, and give a missing slug the framework's 404.

TanStack Start. A route's loader also runs in the browser on client-side navigation; the server function keeps the fetch on the server:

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

React Router v7, registered as `route('*', 'routes/catch-all.tsx')` and `index('routes/catch-all.tsx')`, each with its own `id`. Its code
lives in `app/`, so set `componentsDir` under it (`'app/components/localess'`):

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

Both import `'virtual:localess-init'` once in the root route (above), so `getLocalessClient()` and `LocalessDocument` find the client and
the registry on the server and in the browser.

## Options (`LocalessOptions`)

| Option                                       | Default                | Meaning                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin`, `spaceId`, `token`                 | required               | Passed to `localessInit()`. `localess()` throws if one is missing, or if `token` is not a Public token.                                                                                                                                                                                                                                                                                            |
| `dangerouslyAllowPreviewTokenInBrowser`      | `false`                | Lets a Preview token be `token`, with a warning: only for a deployment that is not public (above).                                                                                                                                                                                                                                                                                                 |
| `version`, `cacheTTL`, `debug`, `enableSync` | as in `localessInit()` | Passed to `localessInit()` unchanged.                                                                                                                                                                                                                                                                                                                                                              |
| `componentsDir`                              | none                   | Folder, from the project root, whose components are registered (below). Unset, no folder is read. React Router v7 keeps code in `app/`.                                                                                                                                                                                                                                                            |
| `components`                                 | none                   | `Record<schemaId, path>`: components registered by hand, paths relative to `componentsDir` (the project root without one), `#ExportName` for a named export. An entry always wins over a file in `componentsDir`; a path that does not resolve fails the build.                                                                                                                                    |
| `fallbackComponent`                          | none                   | Path, as in `components`, of the component a block whose schema has no component renders, instead of the "No component for schema …" message. It receives the same props, and is never registered for a schema, even inside `componentsDir`. `false` renders nothing for such a block, and logs no warning: to keep the message for the people who edit the site, set it in the public build only. |

When the dev server or a build starts, `localess()` prints its configuration in the terminal, so a build log shows which token type and
fallback a deployment used. The browser's console does not get it:

```
[Localess] @localess/react 5.0.0

  Origin          https://my-localess.web.app
  Space           your-space-id
  Token           Public, published content only
  Version         published (default)
  Components      12 from src/components/localess, 3 set by hand
  Fallback        message naming the schema (default)
  Visual Editor   enabled
  Cache           5 minutes (default)
  Debug           disabled (default)
```

A `⚠` marks a likely mistake, such as a `componentsDir` that does not exist. Vite's `logLevel: 'warn'` or `'silent'` hides the message.

`localess()` returns three Vite plugins. One prints that message; the other two generate a virtual module each:

- `virtual:localess-components`: the `components` entries, then every `.tsx` / `.jsx` file under `componentsDir`, in subfolders too, without
  `*.test.*`, `*.spec.*` and `*.stories.*` files; and the fallback component.
- `virtual:localess-init`: imports `localessInit` from `@localess/react` and calls it with your options, that registry and the fallback
  component.

## Which schema a file serves

A file serves the schema whose **type name** its file name gives: `schemaTypeName` (exported by `@localess/react`) turns `-`, `_` and `.`
into word breaks and starts each word upper case, as Localess names a schema's types. So any naming convention works, with no option to set:

| File                                                   | Serves the schema ids                                    |
| ------------------------------------------------------ | -------------------------------------------------------- |
| `HeroBanner.tsx`, `hero-banner.tsx`, `hero_banner.tsx` | `HeroBanner`, `hero-banner`, `hero_banner`, `heroBanner` |
| `page.tsx`, `Page.tsx`                                 | `Page`, `page`                                           |

Localess refuses two schema ids with one type name, so a match is never ambiguous. The case inside a word is kept, as Localess keeps it:
`HTMLBlock.tsx` serves `HTMLBlock`, not `html-block` (`HtmlBlock`).

The component is the file's default export, else its export named after the schema (`hero-banner.tsx` → `export function HeroBanner`). A
file with neither fails when the registry loads, naming the file. Keep helpers and `index.tsx` files out of `componentsDir`: every other
`.tsx` file there is registered.

A `components` entry wins over a file that takes its name, without a warning. Two files with one name (`blocks/Hero.tsx` and
`sections/Hero.tsx`, or `Hero.tsx` and `hero.tsx`) collide: the first in path order is kept, and the app logs a warning naming both.

Prerendering with this plugin needs a second client in the config file; see
[prerendering.md](prerendering.md#prerendering-pages-two-clients-are-expected).
