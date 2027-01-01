# Visual Editor: live editing

The Localess Visual Editor shows your site in an iframe and sends edits to it as the editor types. Live editing works only inside that
iframe.

## Turning it on

Pass `enableSync: true` to `provideLocaless()`. In the browser, inside an iframe (any iframe: the check cannot tell the Visual Editor
apart), it loads the Localess sync script into `<head>`, and `<ll-document>` and `LocalessSyncService` start receiving editor events.
Outside an iframe, or on the server, nothing loads and they do nothing, apart from one warning in the browser's console.

The script loads once the application is stable (`ApplicationRef.whenStable()`), not at bootstrap, so that lazily registered components have
rendered first. It does under zoneless change detection too. Blocks that appear later can be selected as well.

Turn it on only on the deployment editors use, with a flag of your own, not `isDevMode()`: a deployed preview is a production build too. Set
the flag when you build. `app.config.ts` runs in the browser too, where `process.env` does not exist: reading it there stops the app with
`process is not defined`. Use an environment file:

```typescript
// src/environments/environment.ts
export const environment = { preview: false };
```

```typescript
// src/environments/environment.preview.ts
export const environment = { preview: true };
```

```json
// angular.json, in the "configurations" of the "build" target
"preview": {
  "fileReplacements": [
    { "replace": "src/environments/environment.ts", "with": "src/environments/environment.preview.ts" }
  ]
}
```

In `app.config.ts`, set `enableSync: environment.preview`, and build the editors' deployment with
`ng build --configuration production,preview`. In AnalogJS, which builds with Vite, use
`enableSync: import.meta.env['VITE_LOCALESS_PREVIEW'] === 'true'` instead, with the variable set during the build.

## Drafts

An app with server rendering can render drafts from the first byte, on a deployment of its own for editors: the client of
`app.config.server.ts` fetches them, with a Preview token. That file runs on the server only, so it can read a variable when the server
starts:

```typescript
// app.config.server.ts (the imports and `export const config` as in angular-cli.md)
const preview = process.env['LOCALESS_PREVIEW'] === 'true';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    provideLocalessClient({
      token: process.env['LOCALESS_API_TOKEN']!, // drafts need a Preview token
      version: preview ? 'draft' : undefined,
      cacheTTL: preview ? false : 300,
    }),
  ],
};
```

`cacheTTL: false` makes a reload show what was just saved. With a CDN in front of Localess, also set the token's Cache TTL to `0`.

After a click on a `routerLink` the next page shows its draft too, since the browser reads it from that page (`docs/fetching.md`).

When the page is fetched as published, on the public deployment or in a browser-only app with its Public token:

- **On first load the page shows the published version.** Then the editor sends its current state as a `change` as soon as the sync script
  connects, and `<ll-document>` shows the draft.
- **A document that was never published returns `404`**, so the page cannot render until it is published once.

## A preview deployment, step by step

Editors get a deployment of their own, made from the same code:

1. **Build it with sync on:** `ng build --configuration production,preview` ([above](#turning-it-on)).
2. **Start it with `LOCALESS_PREVIEW=true`** and a Preview token in `LOCALESS_API_TOKEN`: the client then reads drafts ([above](#drafts)).
   These two are separate: with only the first, editors start from published content; with only the second, nothing reacts to the editor. A
   browser-only app has only the first.
3. **Allow its host name:** Angular's server answers `400` for one it does not know ([starting it](angular-cli.md#starting-the-server)).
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
  - `connect-src`, for content the browser fetches;
  - `img-src` (and `media-src` for video), if you render assets from it.

Set these on the preview deployment only, in your host's or server's configuration, merged into any policy you already send.

## Clicks in the editor

In the Visual Editor a click selects a block, instead of doing what it does on your site:

- **Nothing inside a block reacts to a click.** The editor's script takes the click first: a link does not open, a `(click)` handler does
  not run, and an accordion, tabs or a carousel stay as they first rendered. The page's own data is a block too, so this is true of
  everything it renders. A header or footer outside it, with no `data-ll-id` around it, works as on the site. Only clicks are taken:
  hovering, scrolling, dragging and timers work.
- **What a click would reveal, editors cannot reach.** Show it in the editor from the start, for example every item of an accordion open.
  After the page has loaded in the browser, `window.self !== window.top` tells you that it is in a frame.
- **A field is selected inside its block.** Put `data-ll-field` on an element inside the one with `data-ll-id`: on the same element a click
  selects the block, and outside every block it does nothing.
- **Only the open document can be selected.** A block of a referenced document selects nothing: editors open that document instead.
- **The script changes how blocks look:** outlines, a highlight under the cursor, `min-height: 5px` on a block with almost no height, and a
  toolbar on the selected block that moves, duplicates or deletes it. None of it is on your site.

## `<ll-document>` does it for you

`<ll-document>` applies `input` and `change` events whose `documentId` is its `document().id`, and re-renders with the edited data. A page
that renders several documents (a page and a shared header) gets each document's own edits.

An edit carries the `links`, `references` and `assets` its data points to, so a link, reference or image picked in the editor shows before
the document is saved. `<ll-document>` applies those the document was fetched with (`resolveLink`, `resolveReference`, `resolveAsset`): a
page that forgot `resolveLink` shows the same `/not-found` link in the editor as it does to visitors.

Most apps need nothing more.

## Your own handling: `LocalessSyncService`

Every method does nothing when sync is not on (`enabled()` is `false`), and waits for the script to load, so you need no checks of your own.

| Member                                             | What it does                                                                                        |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `onDocument<T>(documentId, callback, destroyRef?)` | Calls `callback(data, event)` with one document's edited data, on `input` and `change`              |
| `on(event \| events, callback, destroyRef?)`       | Any event type or types; `callback` gets the matching event (`EventToAppOf<T>`)                     |
| `onChange(callback, destroyRef?)`                  | `input` and `change` of every document                                                              |
| `enabled()`                                        | `true` with `enableSync`, in the browser, inside an iframe                                          |
| `ready()`                                          | A `Promise<void>` that resolves when the script has loaded, at once when sync is off; never rejects |

```typescript
// src/app/header.component.ts
import { Component, effect, inject, input, linkedSignal } from '@angular/core';
import { applyLiveEdit, Content, LocalessSyncService } from '@localess/angular';
import type { Header } from '../../.localess/localess';

@Component({ selector: 'app-header', template: `{{ content().data?.title }}` })
export class HeaderComponent {
  private readonly sync = inject(LocalessSyncService);
  readonly document = input.required<Content<Header>>();
  readonly content = linkedSignal(() => this.document());

  constructor() {
    // An input has no value in the constructor yet: subscribe in an effect, again when the document changes.
    effect(onCleanup => {
      onCleanup(this.sync.onDocument(this.document().id, (_data, event) => this.content.update(content => applyLiveEdit(content, event))));
    });
  }
}
```

- **Applying an edit:** `applyLiveEdit(content, event)` returns the content with the edit's data, and the `links`, `references` and `assets`
  it points to, by the rules above. Apply each edit to the result of the one before: when the editor cannot read the three maps, it sends
  the edit without them, and the content keeps those it has. Setting only the new `data` leaves the maps of the first fetch, where a new id
  is missing.
- **Cleanup:** called in an injection context (a constructor or a field initializer), a subscription is removed when that component,
  directive or service is destroyed. Elsewhere, in `ngOnInit` or an `effect` for instance, pass a `DestroyRef` as the last argument, or call
  the function every method returns, as `onCleanup` does above.
- **A late subscriber** to `onDocument`, one that attaches after the document was already edited, is called once at once with the latest
  edit, so a component that mounts late shows what the editor shows.
- `on` and `onChange` do not filter by document.

### `localessSyncEvent(events)`

The latest event of the given type or types as a `Signal`, `undefined` until one arrives. Call it in an injection context; it is removed
with it.

```typescript
readonly published = localessSyncEvent(['save', 'publish']);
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

The event types are `EventToAppType` (the names) and `EventToAppOf<T>` (the event for given names). `LOCALESS_SYNC_READY` is the injection
token behind `ready()`.

The sync script's own helpers, for code outside the services, are re-exported from `@localess/live-preview`: `loadLocalessSync`,
`isBrowser`, `isServer`, `isIframe`, and `localessEditable` and `localessEditableField`, which return the editor attributes as an object.
