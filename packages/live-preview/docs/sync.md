# Live editing: the sync script and controller

The Localess Visual Editor shows your site in an iframe. A script served by your Localess deployment, `<origin>/scripts/sync-v1.js`, runs in
that page, talks to the editor, and installs `window.localess`, through which your code receives the edits. This page covers loading it and
listening to it. A framework package does all of this for you.

## Turning it on

Live editing belongs on the deployment editors use, and only there. Turn it on with a flag of your own:

```typescript
const enableSync = import.meta.env.VITE_LOCALESS_PREVIEW === 'true'; // Vite gives the browser VITE_* variables only
```

Not `NODE_ENV !== 'production'`: a deployed preview is a production build too, so that turns sync off exactly where editors need it. With
another bundler, use its prefix for browser variables: without it the flag is always false, and nothing tells you.

If a server renders that deployment, it fetches drafts (`version: 'draft'`) with a Preview token, so the page starts from the draft that the
edits apply to. A browser-only page keeps its Public token: it shows the published version first, and the editor sends the current draft as
soon as it connects. Only a document that was never published is not found.

## The sync controller

```typescript
import { applyLiveEdit, createSyncController } from '@localess/live-preview';

export const sync = createSyncController();

// Once, at startup, in the browser
sync.init('https://cms.example.com', enableSync);

// In a view that renders one document
let current = content;
const unsubscribe = sync.onDocument(content.id, (_data, event) => {
  current = applyLiveEdit(current, event); // docs/events.md
  render(current);
});
// On unmount
unsubscribe();
```

| Member                             | Does                                                                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `init(origin, enableSync, debug?)` | When `enableSync` is true, records it and starts loading the script. Each call replaces the last: a falsy flag turns sync off (see below) |
| `isEnabled()`                      | `true` when sync was turned on **and** the code runs in a browser, inside an iframe                                                       |
| `isConfigured()`                   | The flag alone, without the browser and iframe checks                                                                                     |
| `isDebug()`                        | The `debug` flag given to `init`                                                                                                          |
| `ready()`                          | Resolves when the script has loaded, or failed to, or at once when sync is off. Never rejects                                             |
| `on(events, callback)`             | Subscribes to one event name or a list (`docs/events.md`)                                                                                 |
| `onChange(callback)`               | Subscribes to `input` and `change`                                                                                                        |
| `onDocument(documentId, callback)` | Subscribes to `input` and `change` of one document; `callback(data, event)` gets the edited `data` and the event `applyLiveEdit` takes    |

Each subscription returns a function that removes it. When `isEnabled()` is false, subscribing does nothing and returns a function that does
nothing, so callers need no checks of their own. A subscription made before the script has loaded attaches when it loads, and removing it
before then cancels it.

`origin` is your Localess deployment, with its protocol: the same `origin` the server-side client uses. It is not a secret.

### Turning sync off

`init` with a falsy `enableSync` after a truthy one turns sync off: `isEnabled()`, `isConfigured()` and `isDebug()` return `false`,
`ready()` resolves at once, every subscription made through the controller is removed (one still waiting for the script never attaches), and
the kept edits are forgotten. A script that has loaded stays in the page, since a script cannot be unloaded, but the controller no longer
listens to it. A later `init` with a truthy flag turns it on again; subscribe again then.

### `onDocument` and late subscribers

When the preview connects, the editor sends its current state of the document as a `change`. A view that subscribes after that (behind a
fetch, a lazy route, a client-side navigation) would show its fetched copy until the next edit. So the controller keeps the latest edit of
each document, and `onDocument` calls a new subscriber once, straight away, with it. A reconnection (`pong`) clears what it kept.

### One controller, not one per component

Create the controller once per app and share it: each one tracks its own flag and kept edits. It is a factory, not a module-level singleton,
because some frameworks bundle the same module twice; React's App Router puts Server and Client Components in separate module graphs. There,
the server side reads `isConfigured()` and passes the flag down as a prop, and the browser side calls `init` with it.

### `sdk` and `debug`

`createSyncController(sdk?)` takes the package name of the SDK that loads the script, for example `'@localess/react'`. It is set on the
script tag as `data-sdk="<sdk>@<version>"`, with this package's version, and the editor shows it in its connection status. It defaults to
`'@localess/live-preview'`.

`debug: true` sets `data-debug` on the script tag: the script then shows its messages in the preview and logs to the console. Leave it off
for content editors.

## `loadLocalessSync(origin, options?)`

Loads the script without a controller. The controller calls it; call it yourself only to load the script and use `window.localess` directly.

```typescript
await loadLocalessSync('https://cms.example.com', { debug: false, sdk: 'my-integration' });
window.localess?.on('publish', event => refresh(event.documentId));
```

- **On the server** it resolves at once.
- **Outside an iframe** it logs a warning and resolves, loading nothing.
- **When `window.localess` exists**, it resolves at once.
- **Otherwise** it adds `<script id="localess-js-sync">` to `<head>` and resolves when it loads. If that element is already in the page, it
  waits for its `load` event instead.
- **Concurrent calls share one load**, so calling it twice is safe, while its tag is in the page: if something removes the tag (a router
  that replaces `<head>`), the next call loads again.
- **A failed load rejects** every caller waiting on it and removes its `<script>` tag, so the next call loads the script again. The
  controller catches the rejection and logs `[Localess] Failed to load sync script.`; calling its `init` again retries.

## Where the code runs

```typescript
isBrowser(); // typeof window !== 'undefined'
isServer(); // typeof window === 'undefined'
isIframe(); // in a browser and framed
```

`isIframe()` cannot tell the Visual Editor from any other frame. To know the editor is attached, read `window.localess?.inEditor`, which
turns `true` once the editor has answered the script's handshake.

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

The editor is the Localess app, at your `origin`. A response header that forbids framing the preview, or loading the script into it, leaves
the editor blank:

- **`X-Frame-Options`**: do not send it from the preview deployment. Its values allow no other origin.
- **`Content-Security-Policy`**, if you send one, needs the Localess origin in:
  - `frame-ancestors`, so the editor may frame the site (a header only: a `<meta>` policy cannot set it);
  - `script-src`, for the sync script;
  - `connect-src`, if the browser fetches content from the API;
  - `img-src` (and `media-src` for video), if you render assets from it.

Add these on the preview deployment only, merged into your existing policy, so production keeps its own.
