# Visual Editor: live editing

The Localess Visual Editor shows your site in an iframe and sends edits to it as the editor types. Live editing works only inside that
iframe.

## Turning it on

Pass `enableSync: true` to `provideLocaless()`. In the browser, inside an iframe (any iframe: the check cannot tell the Visual Editor
apart), it loads the Localess sync script into `<head>`, and `<ll-document>` and `LocalessSyncService` start receiving editor events.
Outside an iframe, or on the server, nothing loads and they do nothing.

The script loads once the application is stable (`ApplicationRef.whenStable()`), not at bootstrap: it hooks the editable elements present
when the editor answers, so it waits for lazily registered components to render first. It does under zoneless change detection too.

Turn it on only on the deployment editors use, with a flag of your own, for instance from an environment file of a preview build
configuration. Not `isDevMode()`: a deployed preview is a production build too.

## Drafts

The browser's token is a Public token, which reads published content only. What that means for the page the editor opens:

- **On first load the page shows the published version.** Then the editor sends its current state as a `change` as soon as the sync script
  connects, and `<ll-document>` shows the draft.
- **A document that was never published returns `404`** to a Public token, so the page cannot render until it is published once.

In an SSR app, the preview deployment can render drafts from the first byte: a client with a Preview token in `app.config.server.ts`, chosen
by a variable of your own when the server starts, so one build serves both deployments:

```typescript
// app.config.server.ts
const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    process.env['LOCALESS_PREVIEW'] === 'true'
      ? [
          provideLocalessClient({ token: process.env['LOCALESS_API_TOKEN']!, version: 'draft', cacheTTL: false }),
          provideAppInitializer(() => inject(TransferState).set(SHOWS_DRAFTS, true)), // see "After a click" below
        ]
      : [],
  ],
};
```

`cacheTTL: false` makes a reload show what was just saved.

### After a click

A `routerLink` navigation runs the route's resolver in the browser, with the Public token: the next page would show published content, or a
404 if it was never published. A guard on the content route loads it in full from the server instead. `SHOWS_DRAFTS`, which the server sets
above, tells it that the page shows drafts, so the public deployment keeps navigating in the browser:

```typescript
// drafts.ts
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, makeStateKey, PLATFORM_ID, TransferState } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const SHOWS_DRAFTS = makeStateKey<boolean>('shows-drafts');

export const draftPageFromServer: CanActivateFn = (_route, state) => {
  const inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  if (!inBrowser || !inject(Router).navigated || !inject(TransferState).get(SHOWS_DRAFTS, false)) return true;
  inject(DOCUMENT).location.assign(state.url);
  return false;
};

// app.routes.ts
export const routes: Routes = [
  { path: '**', component: SlugComponent, canActivate: [draftPageFromServer], resolve: { content: contentResolver } },
];
```

In AnalogJS, add `canActivate: [draftPageFromServer]` to the page's `routeMeta`. A component that fetches in the browser without navigating,
such as a search, still gets published content.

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

| Event                          | Carries                                                  | When                                                                   |
| ------------------------------ | -------------------------------------------------------- | ---------------------------------------------------------------------- |
| `input`                        | `documentId`, `data`, `links?`, `references?`, `assets?` | while a field is being typed in                                        |
| `change`                       | `documentId`, `data`, `links?`, `references?`, `assets?` | a field's value is confirmed; also the editor's state when it connects |
| `save`, `publish`, `unpublish` | `documentId`                                             | the document is saved, published, unpublished                          |
| `enterSchema`, `hoverSchema`   | `id`, `schema`, `field?`                                 | the editor's cursor enters or hovers a block                           |
| `leaveSchema`                  |                                                          | the cursor leaves a block                                              |
| `pong`                         |                                                          | the editor's heartbeat                                                 |

The event types are `EventToAppType` (the names) and `EventToAppOf<T>` (the event for given names). `LOCALESS_SYNC_READY` is the injection
token behind `ready()`.

The sync script's own helpers, for code outside the services, are re-exported from `@localess/live-preview`: `loadLocalessSync`,
`isBrowser`, `isServer`, `isIframe`, and `localessEditable` and `localessEditableField`, which return the editor attributes as an object.
