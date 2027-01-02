# Visual Editor: live editing

The Localess Visual Editor shows your site in an iframe and sends edits to it as the editor types. Live editing works only inside that
iframe.

## Turning it on

Pass `enableSync: true` to `defineLocaless()`. It then:

1. loads the Localess sync script into `<head>` (in the browser, inside an iframe: any iframe, the check cannot tell the Visual Editor
   apart), and
2. lets `LocalessDocument` and the `localessSyncOn*` functions subscribe to editor events.

Turn it on only on the deployment editors use, with a variable of your own: `enableSync: process.env.LOCALESS_PREVIEW === 'true'`. Not
`NODE_ENV !== 'production'`: a deployed preview is a production build too, so that turns sync off exactly where editors need it. The script
is useless outside the editor, and with `/rsc` a sync-enabled deployment accepts live-edit calls from anyone who can reach it: anyone can
send data for a document that server rendered, and the next render of that page, for whoever requests it, shows that data (see below). The
editor deployment itself fetches drafts with a Preview token and `version: 'draft'`; see [setup.md](setup.md#the-token).

The editor attributes (`localessEditable`, `localessEditableField`, and the ones `LocalessComponent` adds) are emitted whether or not sync
is on, and do nothing outside the editor.

## A preview deployment, step by step

Editors get a deployment of their own, made from the same code:

1. **Set `LOCALESS_PREVIEW=true` and a Preview token** in the deployment's environment, for the build and for the start.
2. **The client reads drafts and caches nothing:** `version: 'draft'`, with `fetchInit: { cache: 'no-store' }` in Next.js, and
   `cacheTTL: false` elsewhere ([Next.js](nextjs.md#ssr-pages-rendered-on-a-server), [React Router](react-router.md),
   [TanStack Start](tanstack-start.md)). A browser-only app keeps its Public token, and starts from the published content.
3. **`enableSync` is on** there, and nowhere else.
4. **Let the editor show it in a frame:** [the headers](#letting-the-editor-load-your-site).
5. **Add its address in Localess,** in Settings → Visual Editor: [which form of the URL](#the-page-the-editor-opens).
6. **Try it:** open a document in Localess, choose "Visual Editor", select a block and type. If nothing reacts, set `debug: true` once, in
   both calls: the client's shows the token's type and every request in the server's log, and the other one shows the messages of the sync
   script in the browser's console.

**Keep visitors out.** A preview deployment shows every draft to whoever has its address. Limiting it to your network (a VPN, or a list of
allowed IP addresses) works in the editor's iframe as well. A login works there only when its pages may be shown in a frame and its cookie
reaches them: put the preview and Localess under one domain (`preview.example.com` and `cms.example.com`), or set the cookie
`SameSite=None; Secure`, which some browsers block.

## The page the editor opens

In Localess, **Settings → Visual Editor** lists the space's environments, each a name and the URL of a deployment of your site. An author
picks "Visual Editor" instead of "Form Mode" above a document, and the editor opens that document's page:

| Environment URL                               | `blog/hello` in the default locale, `en` | `blog/hello` in `de` |
| --------------------------------------------- | ---------------------------------------- | -------------------- |
| `https://preview.example.com/`                | `/blog/hello`                            | `/de/blog/hello`     |
| `https://preview.example.com/{locale}/{slug}` | `/en/blog/hello`                         | `/de/blog/hello`     |

- **Every page of your site starts with its locale, as in `/en/about`? Use the second form.** The first leaves the default locale out.
- **End a URL without a placeholder in `/`.** The locale and the slug are added as they are: `https://preview.example.com` opens
  `https://preview.example.comblog/hello`.
- **No locale in the paths of your site?** With `https://preview.example.com/{slug}` every locale opens `/blog/hello`: the page loads in
  your default locale, and then shows the document's text in the locale being edited (Localess 5.4.0 and later). Its `locale`, and the
  translations or other documents the page fetched, stay those of the default locale.
- `{locale}` and `{slug}` are the only placeholders, and nothing else is added to the URL: no token, no version. **Before Localess 5.4.0**,
  write `{fullSlug}` instead of `{slug}`.
- **The document `home` opens at `/home`**, so the site has to answer that path too, not only `/`.
- **A document without a page of its own**, such as a shared header, also opens at its slug. Its edits show only where a page renders it.
- **Use the address the site ends up on.** After a redirect to another origin (to `www`, from `http` to `https`) the page shows, but gets no
  edits.
- **On your own machine**, use `http://localhost` or `http://127.0.0.1`, with the port. The editor cannot show any other `http://` address.
- **`origin` is the address the editors open Localess at.** With another one, the page never connects in some browsers.

## Letting the editor load your site

The Visual Editor is the Localess app, at your Localess `origin`. It shows the preview deployment in an iframe, and the SDK loads
`<origin>/scripts/sync-v1.js` into the page. A response header that forbids either leaves the editor blank:

- **`X-Frame-Options`**: do not send it from the preview deployment. Its values allow no other origin.
- **`Content-Security-Policy`**, if you send one, needs the Localess origin in:
  - `frame-ancestors`, so the editor may frame the site;
  - `script-src`, for the sync script;
  - `connect-src`, if the browser fetches content (a browser-only app);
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

Next.js reads `headers()` during `next build`, so set `LOCALESS_PREVIEW` and `LOCALESS_ORIGIN` for the build of the preview deployment, not
only when it starts.

Merge these sources into your existing policy rather than adding a second header. Next.js does not apply `headers()` to an
`output: 'export'` build: set the headers in your host's configuration instead.

## Clicks in the editor

In the Visual Editor a click selects a block, instead of doing what it does on your site:

- **Nothing inside a block reacts to a click.** The editor's script takes the click first: a link does not open, an `onClick` does not run,
  and an accordion, tabs or a carousel stay as they first rendered. The page's own data is a block too, so this is true of everything it
  renders. A header or footer outside it, with no `data-ll-id` around it, works as on the site. Only clicks are taken: hovering, scrolling,
  dragging and timers work.
- **What a click would reveal, editors cannot reach.** Show it in the editor from the start, for example every item of an accordion open.
  After the page has loaded in the browser, `window.self !== window.top` tells you that it is in a frame.
- **A field is selected inside its block.** Put `data-ll-field` on an element inside the one with `data-ll-id`: on the same element a click
  selects the block, and outside every block it does nothing.
- **Only the open document can be selected.** A block of a referenced document selects nothing: editors open that document instead.
- **The script changes how blocks look:** outlines, a highlight under the cursor, `min-height: 5px` on a block with almost no height, and a
  toolbar on the selected block that moves, duplicates or deletes it. None of it is on your site.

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

So the server-side `defineLocaless({ components, enableSync })` is all the setup needed; nothing is registered in the browser.

**Security.** A Server Action is a public endpoint. The action drops a call unless the server-side `defineLocaless()` set
`enableSync: true`, the `id` is a document this server rendered through `/rsc`'s `LocalessDocument` with sync on, the event type is known,
the `path` is a same-site absolute path, and for `input` / `change`, `data` is an object and so are `links`, `references` and `assets` when
sent. With sync off, `LocalessDocument` ignores the cache.

**Limits.**

- It needs a running server: not `output: 'export'`. For a static export, see [nextjs.md](nextjs.md#live-editing-on-a-static-export).
- The cache is process memory. On a `default`-mode deployment with several serverless instances, an edit can miss until a later edit reaches
  the same instance. `standalone` deployments and local development run one process and are not affected.
- Next.js refuses a Server Action call over 1 MB, and an edit carries the whole document with everything it points to. If an edit of a large
  document logs `Body exceeded 1 MB limit`, raise the limit on the editor deployment, in `next.config.ts`:
  `experimental: { serverActions: { bodySizeLimit: '4mb' } }`.

## Links, references and assets in an edit

An author who points a button to another document, picks a reference or swaps an image changes ids in the data. The editor sends each edit
with the `links`, `references` and `assets` those ids stand for, so they show before the document is saved. Both `LocalessDocument`
components apply them:

- **Only those the page asked for.** Each is replaced only if the document was fetched with it (`resolveLink`, `resolveReference`,
  `resolveAsset`). A page that forgot `resolveLink` shows the same `/not-found` link in the editor as it does to visitors.
- An edit without them, sent when the editor could not read them, keeps those of the edit before.

In code of your own, apply an edit with `applyLiveEdit(content, event)`: it returns the content with the new data and the three maps, by the
same rules. Apply each edit to the result of the one before, as pattern B does. Setting only the new `data` leaves the maps of the first
fetch, where a new id is missing.

## Patterns for a server-fetched page

Fetch on the server, so the page renders at once, and live edits apply on top.

**A. `LocalessDocument`**: no client file, no refetch. The usual choice in App Router.

```tsx
// app/[locale]/page.tsx
import { LocalessDocument } from '@localess/react/rsc';
import { client } from '@/lib/localess';
import type { Page } from '../../.localess/localess';

export default async function HomePage({ params }: { params: Promise<{ locale?: string }> }) {
  const { locale } = await params;
  const content = await client.getContentBySlug<Page>('home', {
    locale,
    resolveLink: true,
    resolveReference: true,
  });
  return <LocalessDocument document={content} />;
}
```

**B. Manual**: keep the content in your own state and subscribe yourself. The Server Component passes the content down, and the client file
renders it:

```tsx
// app/[locale]/page.tsx
import { client } from '@/lib/localess';
import type { Page } from '../../.localess/localess';
import { PageClient } from './page-client';

export default async function HomePage({ params }: { params: Promise<{ locale?: string }> }) {
  const { locale } = await params;
  const content = await client.getContentBySlug<Page>('home', {
    locale,
    resolveLink: true,
    resolveReference: true,
    resolveAsset: true,
  });
  return <PageClient initialContent={content} />;
}
```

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

  if (!content.data) return null;
  return (
    <main {...localessEditable(content.data)}>
      {content.data.body?.map(item => (
        <LocalessComponent
          key={item._id}
          data={item}
          links={content.links}
          references={content.references}
          assets={content.assets}
          locale={content.locale}
        />
      ))}
    </main>
  );
}
```

Pattern B is a `'use client'` file. It imports from `/rsc`, which re-exports `LocalessComponent` and the sync functions, so one App Router
project imports from one entry point; `@localess/react` works the same in it. It renders in the browser, so its components and sync flag
come from the browser's module graph: it needs the client-side `defineLocaless()` described in
[nextjs.md](nextjs.md#live-editing-on-a-static-export). Pattern A needs none of this, which is why it is the one to use in App Router.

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
- `isSyncDebug()` (default export only; it has no hooks, so a Server Component may import it from `@localess/react`): `defineLocaless()`'s
  `debug` flag when sync is on, for the sync script's logging. Like `isSyncConfigured()`, readable on the server.
- `isSyncConfigured()` (default export only; a Server Component imports it from `@localess/react`): the `enableSync` flag alone. Read it on
  the server and pass it to a Client Component as a prop when the browser graph needs to know.

A subscriber that attaches after the document was already edited is called once at once with the latest edit, so a component that mounts
late (after a fetch, a lazy route or a client-side navigation) does not show stale content until the next edit.

Editor events: `input` (a field's value changes), `change` (a block is added, removed, duplicated or moved, and the editor's state when it
connects), `save`, `publish`, `unpublish`, `pong` (the editor answered the sync script, once per page load), `enterSchema`, `hoverSchema`,
`leaveSchema`. `enterSchema` has the block's `id` and `schema`, `root: true` for the document itself, and `readOnly: true` when the user can
only view the document (Localess 5.2.0 and later). `window.localess` exposes `.on()`, `.onChange()` and `.off()`; prefer the functions
above.

## Re-rendering on the server instead (advanced)

To avoid registering components in the browser for a client-side pattern, re-render on the server and patch the page: on an `input` /
`change` event, `POST` the event to a route handler that renders the page with `applyLiveEdit(content, event)` and returns HTML, then patch
`document.body` with a DOM-diffing library such as `morphdom`, keyed by `data-ll-id`. This needs a running server, not `output: 'export'`.
`/rsc`'s `LocalessDocument` already works this way, so most apps don't need it.
