# TanStack Start

| Mode                                         | `tanstackStart()` in `vite.config.ts` | Who fetches, and when    | The token                              | Fetch in                                         |
| -------------------------------------------- | ------------------------------------- | ------------------------ | -------------------------------------- | ------------------------------------------------ |
| [SSR](#ssr-pages-rendered-on-a-server)       | the default                           | the server, on a request | on the server only                     | a server function, called by the `loader`        |
| [SSG](#ssg-prerendered-pages)                | `prerender` and `pages`               | the build                | in the build only                      | a static server function, called by the `loader` |
| [SPA](#spa-one-page-rendered-in-the-browser) | `spa: { enabled: true }`              | the browser              | in the browser, so only a Public token | the `loader`                                     |

Every example uses `resolveLocaleAndSlug`, the helper in [setup.md](setup.md#routing-cms-pages), as `src/route.ts`, and types from
`@localess/cli` ([setup.md](setup.md#generated-content-types)).

## Set up rendering, in every mode

The Vite plugin registers the components and calls `defineLocaless()` for the server, the build and the browser. It takes no token.

```ts
// vite.config.ts
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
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
        componentsDir: 'src/components/localess', // hero-banner.tsx serves the schema HeroBanner
      }),
      tanstackStart(),
      viteReact(),
    ],
  };
});
```

Import the generated module once, in the root route, and add its types to `compilerOptions.types` in `tsconfig.json`
(`"@localess/react/vite/virtual-modules"`):

```ts
// src/routes/__root.tsx
import 'virtual:localess';
```

Options, the printed configuration and how files match schemas: [vite-plugin.md](vite-plugin.md).

## SSR: pages rendered on a server

Create the client in a file whose name ends in `.server.ts`. TanStack Start refuses to put such a file in the browser bundle, so a wrong
import fails the build instead of shipping the token:

```ts
// src/localess.server.ts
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

A route's `loader` also runs in the browser on client-side navigation; a server function keeps the fetch on the server:

```ts
// src/get-page.ts
import { createServerFn } from '@tanstack/react-start';
import { LocalessApiError, type Content } from '@localess/react/ssr';
import type { Page } from '../.localess/localess';
import { client } from './localess.server';

export const getPage = createServerFn({ method: 'GET' })
  .validator((data: { locale?: string; slug: string }) => data) // older versions of TanStack Start call it .inputValidator()
  .handler(async ({ data }): Promise<Content<Page> | null> => {
    try {
      return await client.getContentBySlug<Page>(data.slug, { locale: data.locale, resolveLink: true, resolveReference: true });
    } catch (error) {
      if (error instanceof LocalessApiError && error.status === 404) return null;
      throw error; // a token or network problem is not a missing page
    }
  });
```

One catch-all route serves every document, `/` included. `LocalessDocument` renders it, on the server and in the browser, and applies live
edits in the browser:

```tsx
// src/routes/$.tsx
import { createFileRoute, notFound } from '@tanstack/react-router';
import { LocalessDocument } from '@localess/react';
import { getPage } from '../get-page';
import { resolveLocaleAndSlug } from '../route';

export const Route = createFileRoute('/$')({
  loader: async ({ params }) => {
    const document = await getPage({ data: resolveLocaleAndSlug(params._splat?.split('/').filter(Boolean)) });
    if (!document) throw notFound();
    return document;
  },
  component: CatchAllPage,
  notFoundComponent: () => <h1>404: there is no page here</h1>,
});

function CatchAllPage() {
  return <LocalessDocument document={Route.useLoaderData()} />;
}
```

**Interface text**, such as a header's labels, comes from `client.getTranslations(locale)`, in a server function the root route's `loader`
calls. Give the root route `shouldReload: true`: the locale is in the child route's part of the URL, so without it the first locale's
translations stay on a client-side navigation.

## SSG: prerendered pages

With `prerender`, the build renders every page in `pages` to static files in `dist/client/`. The
[client's file](#ssr-pages-rendered-on-a-server) and the route are those of SSR. `vite.config.ts` lists the pages:

```ts
// vite.config.ts
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { localess } from '@localess/react/vite';
import { client } from './src/localess.server';

export default defineConfig(async () => {
  const links = await client.getLinks({ kind: 'document' });
  return {
    plugins: [
      localess({
        origin: process.env.LOCALESS_ORIGIN!,
        spaceId: process.env.LOCALESS_SPACE_ID!,
        componentsDir: 'src/components/localess',
      }),
      tanstackStart({
        prerender: { enabled: true, crawlLinks: false },
        pages: [{ path: '/' }, ...Object.values(links).map(link => ({ path: `/${link.fullSlug}` }))],
      }),
      viteReact(),
    ],
  };
});
```

A static host has no server to answer a server function when a visitor follows a link. **Make each one static**: install
`@tanstack/start-static-server-functions` and add its middleware. The build then saves each call's result as a file, which the browser
fetches:

```ts
// src/get-page.ts
import { createServerFn } from '@tanstack/react-start';
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions';

export const getPage = createServerFn({ method: 'GET' })
  .middleware([staticFunctionMiddleware])
  .validator((data: { locale?: string; slug: string }) => data);
// .handler(…), as above
```

- **List `/` yourself.** `getLinks()` returns documents, so it has `/home` but not `/`, and without `/` the site has no home page. Keep
  `/home` in the list too: `findLink` returns it for a link to the home document.
- **With the locale in the URL**, list every page once per locale, and each locale's own home page: `/de`, `/de/home`, `/de/blog/a`. The
  client does not list a space's locales: keep that list in your app.
- **`/` cannot redirect** to the default locale without a server. Give it a route of its own, `src/routes/index.tsx`, whose `head()` returns
  `{ meta: [{ httpEquiv: 'refresh', content: '0;url=/en' }] }`.
- **`crawlLinks: false` matters**: by default TanStack Start also follows every link on the pages, and one that answers `404` fails the
  build. Editors can cause that: `findLink` returns `/not-found` for a document that was deleted or is not published, and a folder has a
  path but no page. The list holds every document already, and TanStack Start adds the routes without parameters itself.
- **Import the client by a relative path.** The config file runs before any Vite plugin or virtual module exists. It works because
  `localess.server.ts` imports only `@localess/react/ssr`, not `virtual:localess`. The config file and the pages run in different module
  graphs, so each has its own instance of the client and its own cache.
- **A config file does not read `.env` into `process.env`.** Load it before the import runs, for example with `node --env-file=.env`, or set
  the variables in the build's environment.

**Rebuild on publish:** in Localess, in your space's Developers → Webhooks, add a webhook with your host's build hook as its URL and the
events `content.published`, `content.unpublished` and `translation.published`. `content.changed` also tells you of a deleted or moved page,
but comes with every saved draft too.

**Live editing works on the static files too**: with `enableSync: true` in `localess()`, the browser applies the edits to the content of the
last build. Build the site twice: the public site with sync off, and a preview build for the editor with sync on and a client with a Preview
token and `version: 'draft'`, and rebuild the preview on publish.

## SPA: one page, rendered in the browser

With `spa: { enabled: true }`, the build renders the root route alone, into `dist/client/_shell.html`, and the host must answer every path
it has no file for with that file.

```ts
// vite.config.ts
tanstackStart({ spa: { enabled: true } }),
```

The browser fetches, so the client's file is no `.server.ts` file, and its token is a Public token:

```ts
// src/localess.ts
import { localessClient } from '@localess/react';

export const client = localessClient({
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN, // a Public token: it is in the JavaScript every visitor downloads
});
```

**Fetch in the route's `loader`, without a server function**: there is no server to answer one.

```tsx
// src/routes/_site.$.tsx
import { createFileRoute, notFound } from '@tanstack/react-router';
import { LocalessApiError, LocalessDocument } from '@localess/react';
import type { Page } from '../../.localess/localess';
import { client } from '../localess';
import { resolveLocaleAndSlug } from '../route';

export const Route = createFileRoute('/_site/$')({
  loader: async ({ params }) => {
    const { locale, slug } = resolveLocaleAndSlug(params._splat?.split('/').filter(Boolean));
    try {
      return await client.getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true });
    } catch (error) {
      if (error instanceof LocalessApiError && error.status === 404) throw notFound();
      throw error;
    }
  },
  component: ContentPage,
  notFoundComponent: () => <h1>404: there is no page here</h1>,
  errorComponent: () => <p role="alert">The content could not be loaded. Try again later.</p>,
});

function ContentPage() {
  return <LocalessDocument document={Route.useLoaderData()} />;
}
```

**Give the root route no `loader` that fetches.** The build runs it, for no page in particular. A header with translations goes in a layout
route under the root:

```tsx
// src/routes/_site.tsx: the layout of every page. Its name starts with _, so it adds nothing to the URL.
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { Header } from '../components/header';
import { client } from '../localess';
import { resolveLocaleAndSlug } from '../route';

export const Route = createFileRoute('/_site')({
  shouldReload: true, // the locale is in the child route's part of the URL: without this, the first locale's translations stay
  loader: async ({ location }) => {
    const { locale } = resolveLocaleAndSlug(location.pathname.split('/').filter(Boolean));
    return { translations: await client.getTranslations(locale ?? 'en') };
  },
  component: SiteLayout,
});

function SiteLayout() {
  return (
    <>
      <Header translations={Route.useLoaderData().translations} />
      <Outlet />
    </>
  );
}
```

What editors see with a Public token: [vite.md](vite.md#live-edits).
