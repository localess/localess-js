# Fetching in a browser-only app

A browser-only app, such as a Vite SPA, or React Router and TanStack Start in SPA mode, has no server to fetch on, so the browser does. If
your framework has loaders that run on a server, or Server Components, fetch there instead: the page arrives with its content, and no token
reaches the browser.

`@localess/react` has no fetching hook. Your router or data library already does that job, with loading states, errors and caching; the SDK
gives it the client, and `LocalessDocument` to render the result with live edits.

| You have                                   | Fetch with                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| React Router (`createBrowserRouter`)       | [a loader](#a-router-loader): the page shows once its content is there      |
| React Router in SPA mode (`ssr: false`)    | [a `clientLoader`](#react-router-in-spa-mode), with the Vite plugin         |
| TanStack Start in SPA mode (`spa.enabled`) | [a `loader`](#tanstack-start-in-spa-mode), with the Vite plugin             |
| Next.js, browser-only                      | [a query or an effect](#nextjs-as-a-browser-only-app), in one exported page |
| TanStack Query or SWR                      | [a query](#tanstack-query-or-swr) in the component                          |
| neither                                    | [`useEffect`](#useeffect)                                                   |

## The client

Create it in a file of its own. A router starts its first loaders as soon as the module that creates it is evaluated, so the client must not
wait for `main.tsx`.

```ts
// localess.ts
import { localessClient } from '@localess/react';

export const space = { origin: import.meta.env.VITE_LOCALESS_ORIGIN, spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID };

export const client = localessClient({
  ...space,
  token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN, // a Public token: it is in the JavaScript every visitor downloads
});
```

`main.tsx` calls `defineLocaless({ ...space, enableSync, components })`, without a token, before it renders the app.

A Public token reads published content only. In the Visual Editor the page therefore starts from the published content, and shows the draft
a moment later: the editor sends its current state as soon as the page's sync script connects. A document that was never published stays a
missing page until it is published once.

Every way below handles the same three outcomes: the document, a missing page (`LocalessApiError` with `status === 404`) and any other
failure, such as an outage. Tell the last two apart: a page that exists must not look missing because Localess is down. The client retries
an outage itself, three attempts in all, and logs a failed request.

## A router loader

```tsx
// content-page.tsx
import { LocalessApiError, LocalessDocument } from '@localess/react';
import { useLoaderData, useRouteError, type LoaderFunctionArgs } from 'react-router';
import type { Page } from './.localess/localess';
import { client } from './localess';
import { resolveLocaleAndSlug } from './route'; // the helper in setup.md, "Routing CMS pages"

export function contentLoader({ params }: LoaderFunctionArgs) {
  const { locale, slug } = resolveLocaleAndSlug(params['*']?.split('/').filter(Boolean));
  return client.getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true });
}

export function ContentPage() {
  return <LocalessDocument document={useLoaderData<typeof contentLoader>()} />;
}

export function ContentError() {
  const error = useRouteError();
  if (error instanceof LocalessApiError && error.status === 404) return <h1>404: there is no page here</h1>;
  return <p role="alert">The content could not be loaded. Try again later.</p>;
}
```

```tsx
// router.tsx
export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    hydrateFallbackElement: <p>Loading…</p>, // on the first load only; later the previous page stays until the next one is ready
    children: [{ path: '*', loader: contentLoader, element: <ContentPage />, errorElement: <ContentError /> }],
  },
]);
```

**A parent route's loader does not run again** when only a child's part of the URL changes. A layout that loads translations for the locale
in `/:locale/…`, matched by the child's `*`, keeps the first locale's. Tell the router when to load them again:

```tsx
{
  path: '/',
  loader: layoutLoader, // client.getTranslations(locale)
  shouldRevalidate: ({ currentUrl, nextUrl }) => localeOf(currentUrl) !== localeOf(nextUrl),
  // …
}
```

## React Router in SPA mode

React Router's framework mode builds a browser-only app with `ssr: false` and no `prerender`. The build renders the root route alone, into
`build/client/index.html`, and the host must answer every path with that file. With `prerender` it is a static site instead, whose content
the build fetches with a private token: [prerendering.md](prerendering.md#prerendering-pages).

```ts
// react-router.config.ts
import type { Config } from '@react-router/dev/config';

export default { ssr: false } satisfies Config;
```

Set up rendering as with a server: the `localess()` plugin in `vite.config.ts` and `import 'virtual:localess'` in `app/root.tsx`
([vite-plugin.md](vite-plugin.md#setup)). Two things differ:

- **The client's file is no `.server.ts` file**, since the browser needs it. Create it as [above](#the-client), in `app/localess.ts`, with a
  Public token.
- **Fetch in `clientLoader`, not in `loader`.** SPA mode refuses a `loader` in every route but the root, and runs the root's in the build,
  where the visitor's URL is not known.

```tsx
// app/routes/catch-all.tsx, registered as route('*', 'routes/catch-all.tsx') and index('routes/catch-all.tsx'), each with its own id
import { LocalessApiError, LocalessDocument } from '@localess/react';
import type { Page } from '../../.localess/localess';
import { client } from '../localess';
import { resolveLocaleAndSlug } from '../route'; // app/route.ts: the helper in setup.md, "Routing CMS pages"
import type { Route } from './+types/catch-all';

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const { locale, slug } = resolveLocaleAndSlug(params['*']?.split('/').filter(Boolean));
  const document = await client.getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true });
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

## TanStack Start in SPA mode

TanStack Start builds a browser-only app with `spa: { enabled: true }`. The build renders the root route alone, into
`dist/client/_shell.html`, and the host must answer every path it has no file for with that file.

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import { localess } from '@localess/react/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    localess({ origin: '...', spaceId: '...', componentsDir: 'src/components/localess' }),
    tanstackStart({ spa: { enabled: true } }),
    viteReact(),
  ],
});
```

Set up rendering as with a server, with `import 'virtual:localess'` in `src/routes/__root.tsx` ([vite-plugin.md](vite-plugin.md#setup)).
Three things differ:

- **The client's file is no `.server.ts` file**, since the browser needs it. Create it as [above](#the-client), in `src/localess.ts`, with a
  Public token.
- **Fetch in the route's `loader`, without a server function**: there is no server to answer one.
- **Give the root route no `loader` that fetches.** The build runs it, for no page in particular. A header with translations goes in a
  layout route under the root.

```tsx
// src/routes/_site.tsx: the layout of every page. Its name starts with _, so it adds nothing to the URL.
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { Header } from '../components/header';
import { client } from '../localess';
import { resolveLocaleAndSlug } from '../route'; // src/route.ts: the helper in setup.md, "Routing CMS pages"

export const Route = createFileRoute('/_site')({
  shouldReload: true, // the locale is in the child route's part of the URL: without this, the first locale's translations stay
  loader: async ({ location }) => {
    const { locale } = resolveLocaleAndSlug(location.pathname.split('/').filter(Boolean));
    return { translations: await client.getTranslations(locale ?? 'en') };
  },
  component: () => (
    <>
      <Header translations={Route.useLoaderData().translations} />
      <Outlet />
    </>
  ),
});
```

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
      return await client.getContentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true });
    } catch (error) {
      if (error instanceof LocalessApiError && error.status === 404) throw notFound();
      throw error;
    }
  },
  component: () => <LocalessDocument document={Route.useLoaderData()} />,
  notFoundComponent: () => <h1>404: there is no page here</h1>,
  errorComponent: () => <p role="alert">The content could not be loaded. Try again later.</p>,
});
```

## Next.js as a browser-only app

Next.js has no SPA mode of its own. For a site made of Localess pages, choose Server Components, or `output: 'export'`, which writes every
page in the build ([prerendering.md](prerendering.md#prerendering-pages)): both deliver the content in the HTML and keep the token private.

If it has to be browser-only, `output: 'export'` can write one page, which the host answers every path with and which renders the site in
the browser:

```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // `next dev` refuses the paths generateStaticParams() does not list, so it runs without the export
  output: process.env.NODE_ENV === 'production' ? 'export' : undefined,
};

export default nextConfig;
```

```tsx
// app/[[...path]]/page.tsx
import { BrowserOnly } from './browser-only';

export function generateStaticParams() {
  return [{ path: [] }]; // out/index.html, and nothing else
}

export default function Page() {
  return <BrowserOnly />;
}
```

```tsx
// app/[[...path]]/browser-only.tsx
'use client';
import dynamic from 'next/dynamic';

// the build renders the page once for every URL, so it must not render the site
export const BrowserOnly = dynamic(() => import('@/site').then(module => module.Site), { ssr: false });
```

`@/site` is a `'use client'` file. It calls `defineLocaless()`, reads the URL with `usePathname()`, and fetches with the client
[above](#the-client) (Next.js puts only variables that start with `NEXT_PUBLIC_` in the browser), through TanStack Query, SWR or
`useEffect`, as below. Import everything from `@localess/react`, never from `/rsc`.

**Links go through `history.pushState()`, not `next/link`.** Next.js follows it, so `usePathname()` gives the new URL and the back button
works. `next/link` asks the host for files of the next page, which this build does not have, and then loads the page in full.

```tsx
// site-link.tsx
'use client';
import type { ComponentProps, MouseEvent } from 'react';

export function SiteLink({ href, ...rest }: ComponentProps<'a'> & { href: string }) {
  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    // leave a new tab or window to the browser
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.history.pushState(null, '', href);
    window.scrollTo(0, 0);
  }
  return <a href={href} onClick={navigate} {...rest} />;
}
```

## TanStack Query or SWR

Put everything the request depends on in the key, the locale included. Turn off the library's retries, since the client has its own, and the
refetch on focus, which could replace an editor's live edits with the published content.

```tsx
import { useQuery } from '@tanstack/react-query';

export function ContentPage({ slug, locale }: { slug: string; locale: string }) {
  const { data, error } = useQuery({
    queryKey: ['content', slug, locale],
    queryFn: () => client.getContentBySlug<Page>(slug, { locale, resolveLink: true }),
    retry: false,
    refetchOnWindowFocus: false,
  });
  if (error) return error instanceof LocalessApiError && error.status === 404 ? <NotFound /> : <LoadError />;
  if (!data) return <p>Loading…</p>;
  return <LocalessDocument document={data} />;
}
```

The same with SWR:

```tsx
import useSWR from 'swr';

const { data, error } = useSWR(['content', slug, locale], () => client.getContentBySlug<Page>(slug, { locale, resolveLink: true }), {
  shouldRetryOnError: false,
  revalidateOnFocus: false,
});
```

## `useEffect`

Without a library, ignore an answer that arrives after the slug changed, or a slow request would replace the page the visitor is on now:

```tsx
export function ContentPage({ slug, locale }: { slug: string; locale: string }) {
  const [state, setState] = useState<{ content?: Content<Page>; error?: unknown }>({});

  useEffect(() => {
    let current = true;
    setState({});
    client.getContentBySlug<Page>(slug, { locale, resolveLink: true }).then(
      content => current && setState({ content }),
      error => current && setState({ error })
    );
    return () => {
      current = false;
    };
  }, [slug, locale]);

  if (state.error) return state.error instanceof LocalessApiError && state.error.status === 404 ? <NotFound /> : <LoadError />;
  if (!state.content) return <p>Loading…</p>;
  return <LocalessDocument document={state.content} />;
}
```

## Live edits

`LocalessDocument` applies them to the document you give it, whichever way it was fetched, and starts again when it is given another one. If
you render the content yourself, subscribe as in [visual-editor.md](visual-editor.md#patterns-for-a-server-fetched-page), pattern B.
