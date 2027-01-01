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
import { defineConfig, envField } from 'astro/config';
import { localess } from '@localess/astro';
import { loadEnv } from 'vite';
import { space } from './src/lib/space.ts';

// This file does not get the values of .env in process.env. A variable of the environment wins over .env.
const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), 'LOCALESS_');

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  env: {
    schema: {
      LOCALESS_API_TOKEN: envField.string({ context: 'server', access: 'secret' }),
      LOCALESS_PREVIEW: envField.boolean({ context: 'server', access: 'secret', default: false }),
    },
  },
  integrations: [
    localess({
      ...space,
      componentsDir: 'src/components/localess',
      livePreview: env.LOCALESS_PREVIEW === 'true', // read when the site is built
    }),
  ],
});
```

```typescript
// src/lib/localess.ts
import { localessClient } from '@localess/astro';
import { LOCALESS_API_TOKEN, LOCALESS_PREVIEW } from 'astro:env/server'; // read where the server runs
import { space } from './space.ts';

export const client = localessClient({
  ...space,
  token: LOCALESS_API_TOKEN, // a Preview token on the preview deployment
  version: LOCALESS_PREVIEW ? 'draft' : undefined,
  cacheTTL: LOCALESS_PREVIEW ? false : 300, // no cache, so a reload shows what was just saved
});
```

With a CDN in front of Localess, also set the preview token's Cache TTL to `0` in Settings → Access Tokens.

`livePreview` and `enableSync` are built in, so set `LOCALESS_PREVIEW` for the preview deployment's build and for its server. To serve both
deployments from one build, leave `livePreview: true` in both: outside an iframe it only adds a small script to each page, which logs the
warning above in every visitor's console, and the variables of each server choose the token and the drafts.

Then [let the editor show it in a frame](#letting-the-editor-load-your-site), and [add its address in Localess](#the-page-the-editor-opens).

**Check it without the editor:** the build prints `Visual Editor   enabled, edits show as they are typed`, and a document that was never
published answers `200`. Without that line, `LOCALESS_PREVIEW` was missing in the build, and the page does not react to the editor. With a
`404`, it was missing where the server runs, and editors do not see drafts.

**Keep visitors out.** A preview deployment shows every draft to whoever has its address. Limiting it to your network (a VPN, or a list of
allowed IP addresses) works in the editor's iframe as well. A login works there only when its pages may be shown in a frame and its cookie
reaches them: put the preview and Localess under one domain (`preview.example.com` and `cms.example.com`), or set the cookie
`SameSite=None; Secure`, which some browsers block.

## `livePreview`: the page applies the draft

With `livePreview`, each edit makes the page POST to its own URL the latest edit of every document edited since it loaded. The integration's
middleware takes them, `getLivePayload(Astro, documentId)` gives the page a document's edit, and `applyLiveEdit` puts it over what the page
fetched:

```astro
---
// src/pages/[...slug].astro
import { applyLiveEdit, getLivePayload, LocalessApiError, type Content } from '@localess/astro';
import LocalessDocument from '@localess/astro/LocalessDocument.astro';
import { client } from '../lib/localess.ts';
import type { Page } from '../../.localess/localess';

let content: Content<Page>;
try {
  content = await client.getContentBySlug<Page>(Astro.params.slug ?? 'home', { resolveLink: true });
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
  translations or other documents the page fetched, stay those of the default locale. This needs `livePreview`: with `enableSync` alone the
  page stays in the default locale, so put `{locale}` in the URL.
- `{locale}` and `{slug}` are the only placeholders, and nothing else is added to the URL: no token, no version. **Before Localess 5.4.0**,
  write `{fullSlug}` instead of `{slug}`.
- **The document `home` opens at `/home`**, so the site has to answer that path too, not only `/`.
- **A document without a page of its own**, such as a shared header, also opens at its slug. Its edits show only where a page renders it.
- **Use the address the site ends up on.** After a redirect to another origin (to `www`, from `http` to `https`) the page shows, but gets no
  edits.
- **On your own machine**, use `http://localhost` or `http://127.0.0.1`, with the port. The editor cannot show any other `http://` address.
- **`origin` is the address the editors open Localess at.** With another one, the page never connects in some browsers.

## Letting the editor load your site

The Visual Editor frames your site in an iframe, and the sync script comes from `origin`. A response header that forbids either leaves the
editor blank:

- **`X-Frame-Options`**: do not send it from the preview deployment. Its values allow no other origin.
- **`Content-Security-Policy`**, if you send one, needs the Localess origin in `frame-ancestors` (a header only: a `<meta>` policy cannot
  set it) and in `script-src`. With Astro's `security.csp`, add it to `scriptDirective.resources`, with `'self'`.

## Clicks in the editor

In the Visual Editor a click selects a block, instead of doing what it does on your site:

- **Nothing inside a block reacts to a click.** The editor's script takes the click first: a link does not open, a click listener does not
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

The integration's scripts cover both modes. For anything else, the sync utilities are exported: `loadLocalessSync(origin)` loads the sync
script (in the browser, inside an iframe; it resolves when `window.localess` is ready), `isBrowser()` and `isIframe()` test where code runs,
and `window.localess` is a `LocalessSync`: `on(events, callback)` receives `EventToApp` events (`EventToAppType` names them;
`EventToAppOf<'input'>` is one of them; `EventCallback` types the callback). Run it in a `<script>` in a page, never in frontmatter, and
await `loadLocalessSync(origin)` first: the integration loads the same script once, and yours may run before it is there.

```astro
<script>
  import { isIframe, loadLocalessSync } from '@localess/astro';
  import { space } from '../lib/space.ts';

  if (isIframe()) {
    await loadLocalessSync(space.origin); // `window.localess` is not there before
    window.localess?.on(['enterSchema'], event => console.log('selected', event));
  }
</script>
```

## Dev toolbar

The integration adds a "Localess" app to Astro's dev toolbar in `astro dev` (`@localess/astro/toolbarApp`), with links to the Localess docs
and the issue tracker. It has no options.
