# Visual Editor: live editing

The Localess Visual Editor shows your site in an iframe and sends edits to it as the editor types. Live editing works only inside that
iframe.

## Turning it on

Pass `enableSync: true` to `defineLocaless()`. In the browser, inside an iframe (any iframe: the check cannot tell the Visual Editor apart),
it loads the Localess sync script into `<head>`, and `LocalessDocument`, `localessSync` and `localessSyncOnDocument` start receiving editor
events. Outside an iframe, or on the server, nothing loads and they do nothing, except for one warning in the browser's console: "Localess
Sync is loaded only in Visual Editor."

Turn it on only on the deployment editors use, with a variable of your own: `enableSync: LOCALESS_PREVIEW`, declared in `src/env.ts`
([setup.md](setup.md#the-environment-variables)). Not `dev` from `$app/env`: a deployed preview is a production build too.

## Drafts

The page the editor opens shows what your client fetched. Give the client of the preview deployment, in `src/lib/server/`, a Preview token,
`version: 'draft'` and `cacheTTL: false` ([setup.md](setup.md#localessclient)): the page then shows drafts from the first byte, and a reload
shows what was just saved. With a CDN in front of Localess, also set that token's Cache TTL to `0`. With published content instead:

- **On first load the page shows the published version.** Then the editor sends its current state as a `change` as soon as the sync script
  connects, and `LocalessDocument` shows the draft.
- **A document that was never published returns `404`**, so the page cannot render until it is published once.

A browser-only app is always in this second case: its token is public.

## A preview deployment, step by step

Editors get a deployment of their own, made from the same code:

1. **Set `LOCALESS_PREVIEW=true` and a Preview token** in the deployment's environment: sync is then on, and the client reads drafts
   ([setup.md](setup.md#localessclient)). **With the Vite plugin** (`import 'virtual:localess'`), set `LOCALESS_PREVIEW=true` for the build
   too: the plugin turns sync on when you build, not when the server starts. Without it the page shows drafts but does not react to the
   editor. A browser-only app keeps its Public token, and starts from the published content.
2. **Let the editor show it in a frame:** [the headers](#letting-the-editor-load-your-site).
3. **Add its address in Localess,** in Settings → Visual Editor: [which form of the URL](#the-page-the-editor-opens).
4. **Try it:** open a document in Localess, choose "Visual Editor", select a block and type. If nothing reacts, set `debug: true` once, in
   both places: in `localessClient()` the server's log shows the token's type and every request, and in `defineLocaless()` or the Vite
   plugin the browser's console shows the messages of the sync script.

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
- **`Content-Security-Policy`**, if you send one (SvelteKit's `kit.csp` option, for instance), needs the Localess origin in:
  - `frame-ancestors`, so the editor may frame the site;
  - `script-src`, for the sync script;
  - `connect-src`, for content the browser fetches;
  - `img-src` (and `media-src` for video), if you render assets from it.

Set these on the preview deployment only, merged into any policy you already send.

## Clicks in the editor

In the Visual Editor a click selects a block, instead of doing what it does on your site:

- **Nothing inside a block reacts to a click.** The editor's script takes the click first: a link does not open, an `onclick` does not run,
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

## `LocalessDocument` does it for you

`LocalessDocument` applies `input` and `change` events whose `documentId` is its `document.id`, and re-renders with the edited data. A page
that renders several documents (a page and a shared header) gets each document's own edits.

An edit carries the `links`, `references` and `assets` its data points to, so a link, reference or image picked in the editor shows before
the document is saved. `LocalessDocument` applies those the document was fetched with (`resolveLink`, `resolveReference`, `resolveAsset`): a
page that forgot `resolveLink` shows the same `/not-found` link in the editor as it does to visitors.

Most apps need nothing more.

## Your own handling

### `localessSyncOnDocument(documentId, callback)`

Calls `callback(data, event)` with the edited data of one document, on `input` and `change`. Returns a function that removes the
subscription: return it from `$effect`, which runs in the browser only and calls it when the component is destroyed. A subscriber that
attaches after the document was already edited (behind a fetch, a lazy route, a client-side navigation) is called once at once with the
latest edit, so it shows what the editor shows.

```svelte
<script lang="ts">
  import { applyLiveEdit, localessSyncOnDocument, type Content } from '@localess/svelte';
  import type { Header } from '../.localess/localess';

  let { document }: { document: Content<Header> } = $props();
  let content = $derived(document); // follows a new document; an edit overwrites it

  $effect(() =>
    localessSyncOnDocument(document.id, (_data, event) => {
      content = applyLiveEdit(content, event);
    })
  );
</script>
```

Assigning to a `$derived` needs Svelte 5.25 or later.

`applyLiveEdit(content, event)` returns the content with the edit's data, and the `links`, `references` and `assets` it points to, by the
rules above. Apply each edit to the result of the one before: when the editor cannot read the three maps, it sends the edit without them,
and the content keeps those it has. Setting only the new `data` leaves the maps of the first fetch, where a new id is missing.

### `localessSync(events)`

A readable store of the latest event of the given type or types, `undefined` until one arrives. It does not filter by document. It
subscribes to the editor while something reads it, `$published` in a template for instance:

```svelte
<script lang="ts">
  import { localessSync } from '@localess/svelte';

  const published = localessSync(['save', 'publish']);
</script>

{#if $published}<p>{$published.type}: {$published.documentId}</p>{/if}
```

| Event                          | Carries                                                  | When                                                                                                                                                                             |
| ------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `input`                        | `documentId`, `data`, `links?`, `references?`, `assets?` | a field's value changes: the author types, or picks a link, a reference or an asset                                                                                              |
| `change`                       | `documentId`, `data`, `links?`, `references?`, `assets?` | a block is added, removed, duplicated or moved; also the editor's state when it connects                                                                                         |
| `save`, `publish`, `unpublish` | `documentId`                                             | the document is saved, published, unpublished                                                                                                                                    |
| `enterSchema`                  | `id`, `schema`, `root?`, `readOnly?`                     | the editor opens a block in its form; `root: true` when it goes back to the whole document; `readOnly: true` when the user can only view the document (Localess 5.2.0 and later) |
| `hoverSchema`                  | `id`, `schema`, `field?`                                 | the cursor is over a block, or one of its fields, in the editor's form                                                                                                           |
| `leaveSchema`                  |                                                          | the cursor leaves a block                                                                                                                                                        |
| `pong`                         |                                                          | the editor answered the sync script, once per page load                                                                                                                          |

The event types are `EventToAppType` (the names) and `EventToAppOf<T>` (the event for given names).
