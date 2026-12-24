# Visual Editor: live editing

The Localess Visual Editor shows your site in an iframe and sends edits to it as the editor types. Live editing works only inside that
iframe.

## Turning it on

Pass `enableSync: true` to `defineLocaless()`. In the browser, inside an iframe (any iframe: the check cannot tell the Visual Editor apart),
it loads the Localess sync script into `<head>`, and `LocalessDocument`, `localessSync` and `localessSyncOnDocument` start receiving editor
events. Outside an iframe, or on the server, nothing loads and they do nothing.

Turn it on only on the deployment editors use, with a variable of your own: `enableSync: LOCALESS_PREVIEW`, declared in `src/env.ts`
([setup.md](setup.md#the-environment-variables)). Not `dev` from `$app/env`: a deployed preview is a production build too.

## Drafts

The page the editor opens shows what your client fetched. Give the client of the preview deployment, in `src/lib/server/`, a Preview token,
`version: 'draft'` and `cacheTTL: false` ([setup.md](setup.md#localessclient)): the page then shows drafts from the first byte, and a reload
shows what was just saved. With published content instead:

- **On first load the page shows the published version.** Then the editor sends its current state as a `change` as soon as the sync script
  connects, and `LocalessDocument` shows the draft.
- **A document that was never published returns `404`**, so the page cannot render until it is published once.

A browser-only app is always in this second case: its token is public.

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

| Event                          | Carries                                                  | When                                                                                     |
| ------------------------------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `input`                        | `documentId`, `data`, `links?`, `references?`, `assets?` | a field's value changes: the author types, or picks a link, a reference or an asset      |
| `change`                       | `documentId`, `data`, `links?`, `references?`, `assets?` | a block is added, removed, duplicated or moved; also the editor's state when it connects |
| `save`, `publish`, `unpublish` | `documentId`                                             | the document is saved, published, unpublished                                            |
| `enterSchema`, `hoverSchema`   | `id`, `schema`, `field?`                                 | the editor's cursor enters or hovers a block                                             |
| `leaveSchema`                  |                                                          | the cursor leaves a block                                                                |
| `pong`                         |                                                          | the editor's heartbeat                                                                   |

The event types are `EventToAppType` (the names) and `EventToAppOf<T>` (the event for given names).
