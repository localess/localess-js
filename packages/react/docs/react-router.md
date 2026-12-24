# React Router (framework mode)

For React Router v7 and v8 in framework mode. The SDK's parts are the same for Remix with Vite, whose own files differ (`@remix-run/dev`'s
plugin, no `react-router.config.ts`, no `./+types/…`); the examples were not run there. An app with `createBrowserRouter` and no React
Router Vite plugin is a Vite app: [vite.md](vite.md#a-router-loader).

| Mode                                         | `react-router.config.ts`          | Who fetches, and when    | The token                              | Fetch in                          |
| -------------------------------------------- | --------------------------------- | ------------------------ | -------------------------------------- | --------------------------------- |
| [SSR](#ssr-pages-rendered-on-a-server)       | the default, `ssr: true`          | the server, on a request | on the server only                     | `loader`, client in `*.server.ts` |
| [SSG](#ssg-prerendered-pages)                | `ssr: false`, with `prerender()`  | the build                | in the build only                      | `loader`, client in `*.server.ts` |
| [SPA](#spa-one-page-rendered-in-the-browser) | `ssr: false`, without `prerender` | the browser              | in the browser, so only a Public token | `clientLoader`                    |

Every example uses `resolveLocaleAndSlug`, the helper in [setup.md](setup.md#routing-cms-pages), as `app/route.ts`, and types from
`@localess/cli` ([setup.md](setup.md#generated-content-types)).

## Set up rendering, in every mode

The Vite plugin registers the components and calls `defineLocaless()` for the server, the build and the browser. It takes no token.

```ts
// vite.config.ts
import { reactRouter } from '@react-router/dev/vite';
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
        enableSync: env.LOCALESS_PREVIEW === 'true', // only on the deployment editors use
        componentsDir: 'app/components/localess', // hero-banner.tsx serves the schema HeroBanner
      }),
      reactRouter(),
    ],
  };
});
```

Import the generated module once, in the root route, and add its types to `compilerOptions.types` in `tsconfig.json`
(`"@localess/react/vite/virtual-modules"`):

```ts
// app/root.tsx
import 'virtual:localess';
```

One catch-all route serves every document. `*` does not match `/`, so the file is registered twice, each time with its own `id`:

```ts
// app/routes.ts
import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
  index('routes/catch-all.tsx', { id: 'home' }),
  route('*', 'routes/catch-all.tsx', { id: 'catch-all' }),
] satisfies RouteConfig;
```

Options, the printed configuration and how files match schemas: [vite-plugin.md](vite-plugin.md).

## SSR: pages rendered on a server

Create the client in a file whose name ends in `.server.ts`. React Router refuses to put such a file in the browser bundle, so a wrong
import fails the build instead of shipping the token:

```ts
// app/localess.server.ts
import { localessClient } from '@localess/react/ssr';

const preview = process.env.LOCALESS_PREVIEW === 'true';

export const client = localessClient({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!, // a Preview token on the preview deployment, a Public token on production
  version: preview ? 'draft' : undefined,
  cacheTTL: preview ? false : 300,
});
```

The token stays on the server, so on the preview deployment this can be a Preview token, and editors see drafts. All options:
[setup.md](setup.md#localessclient). A file that only fetches does not need `virtual:localess`.

Fetch in the route's `loader`, and give a missing slug the framework's 404. `LocalessDocument` renders the document, on the server and in
the browser, and applies live edits in the browser:

```tsx
// app/routes/catch-all.tsx
import { LocalessApiError, LocalessDocument } from '@localess/react';
import type { Page } from '../../.localess/localess';
import { client } from '../localess.server';
import { resolveLocaleAndSlug } from '../route';
import type { Route } from './+types/catch-all';

export async function loader({ params }: Route.LoaderArgs) {
  const { locale, slug } = resolveLocaleAndSlug(params['*']?.split('/').filter(Boolean));
  try {
    const document = await client.getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true });
    return { document };
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) throw new Response('Not Found', { status: 404 });
    throw error; // a token or network problem is not a missing page
  }
}

export default function CatchAllPage({ loaderData }: Route.ComponentProps) {
  return <LocalessDocument document={loaderData.document} />;
}
```

Interface text, such as a header's labels, comes from `client.getTranslations(locale)` in the `loader` of `app/root.tsx`.

## SSG: prerendered pages

With `ssr: false` and `prerender()`, the build runs the same `loader`s and writes every page to `build/client/`, and any static host serves
it. The [client's file](#ssr-pages-rendered-on-a-server) and the route are those of SSR; `react-router.config.ts` lists the pages:

```ts
// react-router.config.ts
import type { Config } from '@react-router/dev/config';
import { client } from './app/localess.server';

export default {
  ssr: false,
  async prerender() {
    const links = await client.getLinks({ kind: 'document' });
    return ['/', ...Object.values(links).map(link => `/${link.fullSlug}`)];
  },
} satisfies Config;
```

- **List `/` yourself.** `getLinks()` returns documents, so it has `/home` but not `/`, and without `/` the site has no home page. Keep
  `/home` in the list too: `findLink` returns it for a link to the home document.
- **With the locale in the URL**, list every page once per locale, and each locale's own home page: `/de`, `/de/home`, `/de/blog/a`. The
  client does not list a space's locales: keep that list in your app.
- **`/` cannot redirect** to the default locale without a server. Give `index()` a route of its own, whose `meta()` returns
  `[{ httpEquiv: 'refresh', content: '0;url=/en' }]`.
- **Import the client by a relative path.** The config file runs before any Vite plugin or virtual module exists. It works because
  `localess.server.ts` imports only `@localess/react/ssr`, not `virtual:localess`. The config file and the pages run in different module
  graphs, so each has its own instance of the client and its own cache.
- **`.env` in `process.env`:** React Router 8 loads it before it reads `react-router.config.ts`. React Router 7 first reads that file
  without it, and `vite.config.ts` does not have it in either version. There, load it yourself, for example with `node --env-file=.env`, or
  set the variables in the build's environment.

React Router follows no links, so what is not in the list is not in the site.

**Translations in the root's `loader`** stay those of the first page on a client-side navigation, since `ssr: false` does not run the root's
loader again. Export the `shouldRevalidate` [below](#the-root-route) from `app/root.tsx`.

**Rebuild on publish:** in Localess, in your space's Developers → Webhooks, add a webhook with your host's build hook as its URL and the
events `content.published`, `content.unpublished` and `translation.published`. `content.changed` also tells you of a deleted or moved page,
but comes with every saved draft too.

**Live editing works on the static files too**: with `enableSync: true` in `localess()`, the browser applies the edits to the content of the
last build. Build the site twice: the public site with sync off, and a preview build for the editor with sync on and a client with a Preview
token and `version: 'draft'`, and rebuild the preview on publish.

## SPA: one page, rendered in the browser

With `ssr: false` and no `prerender`, the build renders the root route alone, into `build/client/index.html`, and the host must answer every
path with that file.

```ts
// react-router.config.ts
import type { Config } from '@react-router/dev/config';

export default { ssr: false } satisfies Config;
```

The browser fetches, so the client's file is no `.server.ts` file, and its token is a Public token:

```ts
// app/localess.ts
import { localessClient } from '@localess/react';

export const client = localessClient({
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN, // a Public token: it is in the JavaScript every visitor downloads
});
```

**Fetch in `clientLoader`, not in `loader`.** SPA mode refuses a `loader` in every route but the root, and runs the root's in the build,
where the visitor's URL is not known.

```tsx
// app/routes/catch-all.tsx
import { LocalessApiError, LocalessDocument } from '@localess/react';
import type { Page } from '../../.localess/localess';
import { client } from '../localess';
import { resolveLocaleAndSlug } from '../route';
import type { Route } from './+types/catch-all';

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const { locale, slug } = resolveLocaleAndSlug(params['*']?.split('/').filter(Boolean));
  const document = await client.getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true });
  return { document };
}

export default function CatchAllPage({ loaderData }: Route.ComponentProps) {
  return <LocalessDocument document={loaderData.document} />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  if (error instanceof LocalessApiError && error.status === 404) return <h1>404: there is no page here</h1>;
  return <p role="alert">The content could not be loaded. Try again later.</p>;
}
```

What editors see with a Public token: [vite.md](vite.md#live-edits).

### The root route

In `app/root.tsx`:

- **Keep `Layout` free of anything that depends on the URL**, such as a header that marks the current locale: the build renders it once for
  every page. Put that in the default export, which only the browser renders.
- **Export a `HydrateFallback`**: `index.html` shows it until the first page's content is there.
- **Translations** for the header come from a `clientLoader` of the root. With `ssr: false` it does not run again on a navigation, so tell
  it when the locale changes:

```tsx
// app/root.tsx
import type { Params, ShouldRevalidateFunctionArgs } from 'react-router';
import type { Route } from './+types/root';
import { client } from './localess';
import { resolveLocaleAndSlug } from './route';

const localeOf = (params: Params) => resolveLocaleAndSlug(params['*']?.split('/').filter(Boolean)).locale;

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  return { translations: await client.getTranslations(localeOf(params) ?? 'en') };
}

export function shouldRevalidate({ currentParams, nextParams, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) {
  return localeOf(currentParams) !== localeOf(nextParams) || defaultShouldRevalidate;
}
```
