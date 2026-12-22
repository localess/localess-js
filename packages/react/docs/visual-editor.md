# Visual Editor: live editing

The Localess Visual Editor shows your site in an iframe and sends edits to it as the editor types. Live editing works only inside that
iframe.

## Turning it on

Pass `enableSync: true` to `localessInit()`. It then:

1. loads the Localess sync script into `<head>` (in the browser, inside an iframe: any iframe, the check cannot tell the Visual Editor
   apart), and
2. lets `useLocaless`, `LocalessDocument` and the `localessSyncOn*` functions subscribe to editor events.

Turn it on only on the deployment editors use, with a variable of your own: `enableSync: process.env.LOCALESS_PREVIEW === 'true'`. Not
`NODE_ENV !== 'production'`: a deployed preview is a production build too, so that turns sync off exactly where editors need it. The script
is useless outside the editor, and with `/rsc` a sync-enabled deployment accepts live-edit calls from anyone who can reach it: anyone can
send data for a document that server rendered, and the next render of that page, for whoever requests it, shows that data (see below). The
editor deployment itself fetches drafts with a Preview token and `version: 'draft'`; see [setup.md](setup.md#localessinit).

The editor attributes (`localessEditable`, `localessEditableField`, and the ones `LocalessComponent` adds) are emitted whether or not sync
is on, and do nothing outside the editor.

## Letting the editor load your site

The Visual Editor is the Localess app, at your Localess `origin`. It shows the preview deployment in an iframe, and the SDK loads
`<origin>/scripts/sync-v1.js` into the page. A response header that forbids either leaves the editor blank:

- **`X-Frame-Options`**: do not send it from the preview deployment. Its values allow no other origin.
- **`Content-Security-Policy`**, if you send one, needs the Localess origin in:
  - `frame-ancestors`, so the editor may frame the site;
  - `script-src`, for the sync script;
  - `connect-src`, if the browser fetches content (`useLocaless`);
  - `img-src` (and `media-src` for video), if you render assets from it.

Next.js, applied on the preview deployment only, so production keeps its own policy:

```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async headers() {
    if (process.env.LOCALESS_PREVIEW !== 'true') return [];
    return [
      {
        source: '/:path*',
        headers: [{ key: 'Content-Security-Policy', value: `frame-ancestors 'self' ${process.env.LOCALESS_ORIGIN}` }],
      },
    ];
  },
};

export default nextConfig;
```

Merge these sources into your existing policy rather than adding a second header. Next.js does not apply `headers()` to an
`output: 'export'` build: set the headers in your host's configuration instead.

## How `/rsc` live editing works

`/rsc`'s `LocalessDocument` is a Server Component. It renders a small `'use client'` listener next to the content. Inside the editor iframe
the listener loads the sync script and, on each `input`, `change`, `save`, `publish` or `unpublish` event for its own `document.id`, calls a
Server Action that ships with the SDK:

- On `input` / `change`, the action keeps the edited data, with the links, references and assets it points to, in an in-process cache, keyed
  by the document's `id`.
- On `save` / `publish` / `unpublish`, it clears that entry: the API is the source of truth again.
- It then calls `revalidatePath` from `next/cache`, and Next.js re-renders the Server Component tree. `LocalessDocument` uses the cached
  edit once, with the server's component registry and [`applyLiveEdit`'s rules](#links-references-and-assets-in-an-edit).

The listeners on a page share one sync script and keep each document's latest edit, so a page reached by client-side navigation runs the
action with an edit the editor sent before it at once, instead of showing published content until the next edit.

So the server-side `localessInit({ components, enableSync })` is all the setup needed; nothing is registered in the browser.

**Security.** A Server Action is a public endpoint. The action drops a call unless the server-side `localessInit()` set `enableSync: true`,
the `id` is a document this server rendered through `/rsc`'s `LocalessDocument` with sync on, the event type is known, the `path` is a
same-site absolute path, and for `input` / `change`, `data` is an object and so are `links`, `references` and `assets` when sent. With sync
off, `LocalessDocument` ignores the cache.

**Limits.**

- It needs a running server: not `output: 'export'`. For a static export, see
  [prerendering.md](prerendering.md#live-editing-on-a-static-export).
- The cache is process memory. On a `default`-mode deployment with several serverless instances, an edit can miss until a later edit reaches
  the same instance. `standalone` deployments and local development run one process and are not affected.
- Next.js refuses a Server Action call over 1 MB, and an edit carries the whole document with everything it points to. If an edit of a large
  document logs `Body exceeded 1 MB limit`, raise the limit on the editor deployment, in `next.config.ts`:
  `experimental: { serverActions: { bodySizeLimit: '4mb' } }`.

## Links, references and assets in an edit

An author who points a button to another document, picks a reference or swaps an image changes ids in the data. The editor sends each edit
with the `links`, `references` and `assets` those ids stand for, so they show before the document is saved. `LocalessDocument` (both),
`useLocalessContent` and `useLocaless` apply them:

- **Only those the page asked for.** Each is replaced only if the document was fetched with it (`resolveLink`, `resolveReference`,
  `resolveAsset`). A page that forgot `resolveLink` shows the same `/not-found` link in the editor as it does to visitors.
- An edit without them, sent when the editor could not read them, keeps those of the edit before.

In code of your own, apply an edit with `applyLiveEdit(content, event)`: it returns the content with the new data and the three maps, by the
same rules. Apply each edit to the result of the one before, as pattern C does. Setting only the new `data` leaves the maps of the first
fetch, where a new id is missing.

## Patterns for a server-fetched page

Fetch on the server and pass the content down, so the page renders at once and live edits apply on top. The Server Component is the same for
patterns A and C:

```tsx
// app/[locale]/page.tsx
import { getLocalessClient } from '@localess/react/rsc';
import type { Page } from '../../.localess/localess';
import { PageClient } from './page-client';

export default async function HomePage({ params }: { params: Promise<{ locale?: string }> }) {
  const { locale } = await params;
  const content = await getLocalessClient().getContentBySlug<Page>('home', {
    locale,
    resolveLink: true,
    resolveReference: true,
  });
  return <PageClient initialContent={content} locale={locale} />;
}
```

**A. `useLocaless`**: refetches in the browser and shows the server content until it has loaded. Needs a client-side `localessInit()` with a
public token, because the hook fetches in the browser.

```tsx
// app/[locale]/page-client.tsx
'use client';
import { LocalessComponent, localessEditable, useLocaless } from '@localess/react/rsc';
import type { Content } from '@localess/react';
import type { Page } from '../../.localess/localess';

export function PageClient({ initialContent, locale }: { initialContent: Content<Page>; locale?: string }) {
  const content = useLocaless<Page>('home', { locale, resolveLink: true }) ?? initialContent;
  return (
    <main {...localessEditable(content.data)}>
      {content.data?.body?.map(item => (
        <LocalessComponent key={item._id} data={item} links={content.links} references={content.references} />
      ))}
    </main>
  );
}
```

**B. `LocalessDocument`**: no client file, no refetch. The usual choice in App Router.

```tsx
// app/[locale]/page.tsx
import { getLocalessClient, LocalessDocument } from '@localess/react/rsc';
import type { Page } from '../../.localess/localess';

export default async function HomePage({ params }: { params: Promise<{ locale?: string }> }) {
  const { locale } = await params;
  const content = await getLocalessClient().getContentBySlug<Page>('home', {
    locale,
    resolveLink: true,
    resolveReference: true,
  });
  return <LocalessDocument document={content} />;
}
```

**C. Manual**: keep the content in your own state and subscribe yourself.

```tsx
// app/[locale]/page-client.tsx
'use client';
import { useEffect, useState } from 'react';
import { applyLiveEdit, LocalessComponent, localessEditable, localessSyncOnDocument } from '@localess/react/rsc';
import type { Content } from '@localess/react';
import type { Page } from '../../.localess/localess';

export function PageClient({ initialContent }: { initialContent: Content<Page> }) {
  const [content, setContent] = useState(initialContent);

  useEffect(
    () => localessSyncOnDocument(initialContent.id, (_data, event) => setContent(current => applyLiveEdit(current, event))),
    [initialContent.id]
  );

  return (
    <main {...localessEditable(content.data)}>
      {content.data?.body?.map(item => (
        <LocalessComponent key={item._id} data={item} links={content.links} references={content.references} />
      ))}
    </main>
  );
}
```

Patterns A and C are `'use client'` files. They import from `/rsc`, which re-exports the default export's hooks, `LocalessComponent` and
sync functions, so one App Router project imports from one entry point; `@localess/react` works the same in them. They run in the browser,
so their registry and sync flag come from the browser's module graph: they need the client-side `localessInit()` described in
[prerendering.md](prerendering.md#live-editing-on-a-static-export), with a public token. Pattern B needs none of this, which is why it is
the one to use in App Router.

## Sync functions

All of them do nothing unless `isSyncEnabled()` is true, wait for the sync script internally, and return an unsubscribe function you can
return from `useEffect`.

- `localessSyncOnDocument(documentId, callback)`: `input` / `change` events for one document; calls `callback(data, event)` with the edited
  data and the event, which `applyLiveEdit(content, event)` takes.
- `localessSyncOn(event | event[], callback)`: any editor event, for every document.
- `localessSyncOnChange(callback)`: `input` and `change` for every document.
- `localessSyncReady()`: resolves when the sync script has loaded, at once when sync is off. Never rejects.
- `isSyncEnabled()`: `enableSync` was set, the code runs in the browser, and the page is inside an iframe (any iframe: the check cannot tell
  the Visual Editor apart).
- `isSyncDebug()` (default export only; it has no hooks, so a Server Component may import it from `@localess/react`): `localessInit()`'s
  `debug` flag when sync is on, for the sync script's logging. Like `isSyncConfigured()`, readable on the server.
- `isSyncConfigured()` (default export only; a Server Component imports it from `@localess/react`): the `enableSync` flag alone. Read it on
  the server and pass it to a Client Component as a prop when the browser graph needs to know.

A subscriber that attaches after the document was already edited is called once at once with the latest edit, so a component that mounts
late (after a fetch, a lazy route or a client-side navigation) does not show stale content until the next edit.

Editor events: `input` (typing), `change` (a value confirmed), `save`, `publish`, `unpublish`, `pong` (heartbeat), `enterSchema`,
`hoverSchema`, `leaveSchema`. `window.localess` exposes `.on()`, `.onChange()` and `.off()`; prefer the functions above.

## Re-rendering on the server instead (advanced)

To avoid registering components in the browser for a client-side pattern, re-render on the server and patch the page: on an `input` /
`change` event, `POST` the event to a route handler that renders the page with `applyLiveEdit(content, event)` and returns HTML, then patch
`document.body` with a DOM-diffing library such as `morphdom`, keyed by `data-ll-id`. This needs a running server, not `output: 'export'`.
`/rsc`'s `LocalessDocument` already works this way, so most apps don't need it.
