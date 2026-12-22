# Visual Editor: live editing

The Localess Visual Editor shows your site in an iframe. With sync on, the integration adds a script to every page that, inside an iframe,
loads the Localess sync script from `origin`: editors can click a block to select it, and the site follows their edits. Outside an iframe it
logs one warning ("Localess Sync is loaded only in Visual Editor.") and does nothing. If the sync script fails to load (a blocked origin, a
CSP without it in `script-src`), it logs `[Localess] Failed to load sync script.` and the page works without live editing.

## Two modes

|                                   | `enableSync: true`                   | `livePreview: true`                                                          |
| --------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------- |
| Shows                             | the saved content, after a reload    | each edit as it is typed                                                     |
| On `input`, `change`              | nothing                              | re-renders the page on the server with the edited draft, and patches the DOM |
| On `save`, `publish`, `unpublish` | reloads the page (debounced, 500 ms) | reloads the page                                                             |
| Output                            | static or server                     | `output: 'server'` only: the build fails otherwise                           |

`livePreview` wins when both are set. `enableSync` ignores `input` and `change` on purpose: the editor sends a `change` on every connect, so
reloading on it would loop, and a reload cannot show unsaved edits anyway. Under static output a production build keeps serving its
prerendered HTML, so there `enableSync` gives click-to-select only; `astro dev` shows new content after the reload.

## A preview deployment

Turn sync on only on the deployment editors open in the Visual Editor, with a variable of your own, not `import.meta.env.DEV`: a deployed
preview is a production build too. That deployment also reads drafts, with a Preview token, so a reload after a save shows the saved draft:

```js
// astro.config.mjs
import node from '@astrojs/node';
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import { localess } from '@localess/astro';

const env = loadEnv(process.env.NODE_ENV, process.cwd(), '');
const preview = env.LOCALESS_PREVIEW === 'true';

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [
    localess({
      origin: env.LOCALESS_ORIGIN,
      spaceId: env.LOCALESS_SPACE_ID,
      token: env.LOCALESS_API_TOKEN, // a Preview token on the preview deployment
      version: preview ? 'draft' : undefined,
      cacheTTL: preview ? false : 300,
      componentsDir: 'src/components/localess',
      livePreview: preview,
    }),
  ],
});
```

The options are built in (`docs/setup.md`), so the preview deployment is a build of its own, with its own variables.

## `livePreview`: the page applies the draft

With `livePreview`, each edit makes the page POST to its own URL the latest edit of every document edited since it loaded. The integration's
middleware takes them, `getLivePayload(Astro, documentId)` gives the page a document's edit, and `applyLiveEdit` puts it over what the page
fetched:

```astro
---
// src/pages/[...slug].astro
import { applyLiveEdit, getLivePayload, getLocalessClient, LocalessApiError, type Content } from '@localess/astro';
import LocalessDocument from '@localess/astro/LocalessDocument.astro';
import type { Page } from '../../.localess/localess';

let content: Content<Page>;
try {
  content = await getLocalessClient().getContentBySlug<Page>(Astro.params.slug ?? 'home', { resolveLink: true });
} catch (error) {
  if (error instanceof LocalessApiError && error.status === 404) {
    Astro.response.status = 404;
    return Astro.rewrite('/404');
  }
  throw error;
}

const preview = await getLivePayload<Page>(Astro, content.id);
if (preview.data) content = applyLiveEdit(content, preview);
---

<LocalessDocument document={content} />
```

- **Pass the rendered document's `id`.** The payload holds an edit only for a document the editor has edited since the page loaded, so a
  page that renders several documents (a shared header and the page) shows the edits of each, and keeps the others, or a page the editor
  navigated to inside the preview, as fetched.
- **It carries the edited `data`, and the `links`, `references` and `assets` it points to**, so a link, reference or image picked in the
  editor shows before the document is saved. Setting only the new `data` leaves those of the fetch, where a new id is missing.
- **`applyLiveEdit` replaces only those the page asked for** (`resolveLink`, `resolveReference`, `resolveAsset`): a page that forgot
  `resolveLink` shows the same `/not-found` link in the editor as it does to visitors. When the editor cannot read them, the page gets those
  of the edit before.
- **It is empty on every other request**, so the page renders what it fetched.
- The browser then patches the new HTML into the page with `morphdom`, keyed by `data-ll-id`: the root element of each schema component
  needs `localessEditable(data)` (`docs/components.md`). The editor's own highlight and messages are kept.
- The page must render on request: a page with `export const prerender = true` gets no POST.

The middleware (`@localess/astro/middleware`, added by the integration, `order: 'pre'`) accepts a POST only when the browser marks it
same-origin (`Sec-Fetch-Site: same-origin`) and its `spaceId` is the one in `localess()`, and drops an edit whose `data`, `links`,
`references` or `assets` is not an object. Other requests pass through untouched. `handleLocalessMessage(event)` is the browser side, called
by the integration's script for each editor event; you do not call it.

## Letting the editor load your site

The Visual Editor frames your site in an iframe, and the sync script comes from `origin`. A response header that forbids either leaves the
editor blank:

- **`X-Frame-Options`**: do not send it from the preview deployment. Its values allow no other origin.
- **`Content-Security-Policy`**, if you send one, needs the Localess origin in `frame-ancestors` (a header only: a `<meta>` policy cannot
  set it) and in `script-src`. With Astro's `security.csp`, add it to `scriptDirective.resources`, with `'self'`.

## Your own handling

The integration's scripts cover both modes. For anything else, the sync utilities are exported: `loadLocalessSync(origin)` loads the sync
script (in the browser, inside an iframe; it resolves when `window.localess` is ready), `isBrowser()` and `isIframe()` test where code runs,
and `window.localess` is a `LocalessSync`: `on(events, callback)` receives `EventToApp` events (`EventToAppType` names them;
`EventToAppOf<'input'>` is one of them; `EventCallback` types the callback). Run it in a `<script>` in a page, never in frontmatter.

```astro
<script>
  import { isIframe } from '@localess/astro';

  if (isIframe()) {
    window.localess?.on(['enterSchema'], event => console.log('selected', event));
  }
</script>
```

## Dev toolbar

The integration adds a "Localess" app to Astro's dev toolbar in `astro dev` (`@localess/astro/toolbarApp`), with links to the Localess docs
and the issue tracker. It has no options.
