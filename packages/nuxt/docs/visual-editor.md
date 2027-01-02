# Visual Editor: live editing

The Localess Visual Editor shows your site in an iframe and sends edits to it as the editor types. Live editing works only inside that
iframe.

## A preview deployment

Give editors a deployment of their own, which the Visual Editor opens:

|              | Preview deployment | Production                |
| ------------ | ------------------ | ------------------------- |
| `version`    | `'draft'`          | unset: published          |
| `enableSync` | `true`             | `false`                   |
| `cacheTTL`   | `false`            | `300`, or your choice     |
| `token`      | a Preview token    | a Preview or Public token |

```typescript
// nuxt.config.ts
const preview = process.env.LOCALESS_PREVIEW === 'true';

export default defineNuxtConfig({
  modules: ['@localess/nuxt'],
  localess: {
    origin: process.env.LOCALESS_ORIGIN!,
    spaceId: process.env.LOCALESS_SPACE_ID!,
    token: process.env.LOCALESS_API_TOKEN,
    componentsDir: '~/components/localess',
    version: preview ? 'draft' : undefined,
    enableSync: preview,
    cacheTTL: preview ? false : 300,
  },
});
```

One build can serve both deployments instead: leave the three options at their production values, and start the preview deployment's server
with `NUXT_LOCALESS_VERSION=draft`, `NUXT_LOCALESS_CACHE_TTL=false` and `NUXT_PUBLIC_LOCALESS_ENABLE_SYNC=true`, which replace them
(`docs/setup.md`), and with a Preview token in `NUXT_LOCALESS_TOKEN` if the build has a Public one, which cannot read drafts. The server
prints none of this when it starts, so open a page with a draft: with a Public token every page answers `500`, and the log says why. Headers
set in `nuxt.config.ts` by the build's `LOCALESS_PREVIEW` are the same in both deployments. A site made with `nuxt generate` has no server
to start: generate it twice (`docs/nuxt.md#live-editing-on-a-static-site`).

Server routes pass no `version`: `useLocalessServerClient()` reads the one set here (`docs/fetching.md`). Switch on a variable of your own,
not `NODE_ENV`: a deployed preview is a production build too.

Then [let the editor show it in a frame](#letting-the-editor-load-your-site), and [add its address in Localess](#the-page-the-editor-opens).

**Keep visitors out.** A preview deployment shows every draft to whoever has its address. Limiting it to your network (a VPN, or a list of
allowed IP addresses) works in the editor's iframe as well. A login works there only when its pages may be shown in a frame and its cookie
reaches them: put the preview and Localess under one domain (`preview.example.com` and `cms.example.com`), or set the cookie
`SameSite=None; Secure`, which some browsers block.

## What `enableSync` does

In the browser, inside an iframe (any iframe: the check cannot tell the Visual Editor apart), it loads the Localess sync script into
`<head>`, and `LocalessDocument` starts applying edits. On the server, and outside an iframe, it does nothing, except for one warning in the
browser's console: "Localess Sync is loaded only in Visual Editor." The editor attributes (`localessEditable`, `localessEditableField`, and
the ones `LocalessComponent` adds) are rendered either way and do nothing outside the editor.

`LocalessDocument` applies `input` and `change` events whose `documentId` is its `document.id`, so a page that renders several documents (a
page and a shared header) gets each one's own edits. When the sync script connects, the editor sends its current state as a `change`, so the
page shows the draft even if it was rendered from published content.

An edit carries the `links`, `references` and `assets` its data points to, so a link, reference or image picked in the editor shows before
the document is saved. `LocalessDocument` applies those the document was fetched with (`resolveLink`, `resolveReference`, `resolveAsset`): a
page that forgot `resolveLink` shows the same `/not-found` link in the editor as it does to visitors.

## Drafts

Draft content comes from the server routes, with the Preview `token` and the module's `version: 'draft'`. Live editing needs no token in the
browser: the editor sends its edits to the page. A document that was never published returns `404` to anything but a Preview token.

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

- **`X-Frame-Options`**: do not send it from the preview deployment.
- **`Content-Security-Policy`**, if you send one, needs the Localess origin in `frame-ancestors`, `script-src`, `connect-src` (if the
  browser fetches), and `img-src` / `media-src` for assets.

With `routeRules`, on the preview build only:

```typescript
// nuxt.config.ts
routeRules: preview
  ? { '/**': { headers: { 'Content-Security-Policy': `frame-ancestors 'self' ${process.env.LOCALESS_ORIGIN}` } } }
  : {},
```

Merge these sources into a policy you already send (for example from `nuxt-security`) rather than adding a second header.

## Clicks in the editor

In the Visual Editor a click selects a block, instead of doing what it does on your site:

- **Nothing inside a block reacts to a click.** The editor's script takes the click first: a link does not open, a `@click` handler does not
  run, and an accordion, tabs or a carousel stay as they first rendered. The page's own data is a block too, so this is true of everything
  it renders. A header or footer outside it, with no `data-ll-id` around it, works as on the site. Only clicks are taken: hovering,
  scrolling, dragging and timers work.
- **What a click would reveal, editors cannot reach.** Show it in the editor from the start, for example every item of an accordion open.
  After the page has loaded in the browser, `window.self !== window.top` tells you that it is in a frame.
- **A field is selected inside its block.** Put `data-ll-field` on an element inside the one with `data-ll-id`: on the same element a click
  selects the block, and outside every block it does nothing.
- **Only the open document can be selected.** A block of a referenced document selects nothing: editors open that document instead.
- **The script changes how blocks look:** outlines, a highlight under the cursor, `min-height: 5px` on a block with almost no height, and a
  toolbar on the selected block that moves, duplicates or deletes it. None of it is on your site.

## Your own handling

All of this comes from `@localess/vue`.

`localessSyncOnDocument(documentId, callback)` calls `callback(data, event)` with one document's edited data on `input` and `change`, and
returns a function that removes the subscription. A late subscriber is called once at once with the latest edit.

```vue
<script setup lang="ts">
import { applyLiveEdit, localessSyncOnDocument, type Content } from '@localess/vue';
import type { Header } from '~~/.localess/localess';

const props = defineProps<{ document: Content<Header> }>();
const content = shallowRef(props.document);

let unsubscribe: (() => void) | undefined;
onMounted(() => {
  unsubscribe = localessSyncOnDocument(props.document.id, (_data, event) => {
    content.value = applyLiveEdit(content.value, event);
  });
});
onScopeDispose(() => unsubscribe?.());
</script>
```

`applyLiveEdit(content, event)` returns the content with the edit's data, and the `links`, `references` and `assets` it points to, by the
rules above. Apply each edit to the result of the one before: when the editor cannot read the three maps, it sends the edit without them,
and the content keeps those it has. Setting only the new `data` leaves the maps of the first fetch, where a new id is missing.

`useLocalessSync(events)` (auto-imported) is a `Ref` holding the latest event of the given types, from any document: `input`, `change` (with
`documentId`, `data` and what it points to), `save`, `publish`, `unpublish` (with `documentId`), `enterSchema`, `hoverSchema`,
`leaveSchema`, `pong`. `enterSchema` has the block's `id` and `schema`, `root: true` for the document itself, and `readOnly: true` when the
user can only view the document (Localess 5.2.0 and later).

```typescript
const saved = useLocalessSync(['save', 'publish']);
watch(saved, event => {
  if (event?.documentId === content.value?.id) refresh();
});
```
