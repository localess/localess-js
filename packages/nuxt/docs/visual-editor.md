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
    version: preview ? 'draft' : undefined,
    enableSync: preview,
    cacheTTL: preview ? false : 300,
  },
});
```

One build can serve both deployments instead: leave the three options at their production values, and start the preview deployment's server
with `NUXT_LOCALESS_VERSION=draft`, `NUXT_LOCALESS_CACHE_TTL=false` and `NUXT_PUBLIC_LOCALESS_ENABLE_SYNC=true`, which replace them
(`docs/setup.md`), and with a Preview token in `NUXT_LOCALESS_TOKEN` if the build has a Public one, which cannot read drafts. A site made
with `nuxt generate` has no server to start: generate it twice (`docs/nuxt.md#live-editing-on-a-static-site`).

Server routes pass no `version`: `useLocalessServerClient()` reads the one set here (`docs/fetching.md`). Switch on a variable of your own,
not `NODE_ENV`: a deployed preview is a production build too.

## What `enableSync` does

In the browser, inside an iframe (any iframe: the check cannot tell the Visual Editor apart), it loads the Localess sync script into
`<head>`, and `LocalessDocument` starts applying edits. On the server, and outside an iframe, it does nothing. The editor attributes
(`localessEditable`, `localessEditableField`, and the ones `LocalessComponent` adds) are rendered either way and do nothing outside the
editor.

`LocalessDocument` applies `input` and `change` events whose `documentId` is its `document.id`, so a page that renders several documents (a
page and a shared header) gets each one's own edits. When the sync script connects, the editor sends its current state as a `change`, so the
page shows the draft even if it was rendered from published content.

An edit carries the `links`, `references` and `assets` its data points to, so a link, reference or image picked in the editor shows before
the document is saved. `LocalessDocument` applies those the document was fetched with (`resolveLink`, `resolveReference`, `resolveAsset`): a
page that forgot `resolveLink` shows the same `/not-found` link in the editor as it does to visitors.

## Drafts

Draft content comes from the server routes, with the Preview `token` and the module's `version: 'draft'`. Live editing needs no token in the
browser: the editor sends its edits to the page. A document that was never published returns `404` to anything but a Preview token.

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
`leaveSchema`, `pong`.

```typescript
const saved = useLocalessSync(['save', 'publish']);
watch(saved, event => {
  if (event?.documentId === content.value?.id) refresh();
});
```
