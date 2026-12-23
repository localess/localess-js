# Fetching in a browser-only app

A browser-only app, such as a Vite SPA, has no server to fetch on, so the browser does. If your framework has loaders that run on a server,
or Server Components, fetch there instead: the page arrives with its content, and no token reaches the browser.

`@localess/react` has no fetching hook. Your router or data library already does that job, with loading states, errors and caching; the SDK
gives it the client, and `LocalessDocument` to render the result with live edits.

| You have                             | Fetch with                                                             |
| ------------------------------------ | ---------------------------------------------------------------------- |
| React Router (`createBrowserRouter`) | [a loader](#a-router-loader): the page shows once its content is there |
| TanStack Query or SWR                | [a query](#tanstack-query-or-swr) in the component                     |
| neither                              | [`useEffect`](#useeffect)                                              |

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
