# `@localess/live-preview`: guide for coding agents

The browser side of the Localess Visual Editor: the attributes that make a block selectable, the
loader of the editor's sync script, and a controller that delivers editor events so a page re-renders
as an author types. It holds no token and depends on nothing beyond `@localess/model`. This guide and
the `docs/` folder next to it ship with the package, so they describe the installed version. Prefer
them to what you remember. Paths in this file, such as `docs/sync.md`, are relative to the folder that
holds it: the installed package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Use it, or a framework package?

| You are writing | Use |
|---|---|
| A React, Vue, Nuxt, Svelte, Angular or Astro app | that framework package: it loads the script, applies edits, and re-exports the attribute helpers |
| A framework with no Localess package, or plain browser code | `@localess/live-preview` |
| Code that imports these names from `@localess/client` | `@localess/live-preview`: those re-exports are deprecated |

## Rules

- **Mark each block with `localessEditable(block)`** on its root element, and a field with
  `localessEditableField<Block>('name')`. `block` is the object as fetched, with `_id` and `_schema`.
  The attributes do nothing outside the editor, so emit them always.
- **Turn sync on only on the preview deployment**, with a flag of your own
  (in a Vite app `VITE_LOCALESS_PREVIEW`: it hides other names from the browser), not `NODE_ENV`: a
  preview is a production build too.
- **One controller per app:** `createSyncController()` once, `init(origin, enabled)` once at
  startup, never per component. It is a factory so that separate bundles get separate instances.
- **Apply edits with `sync.onDocument(content.id, (_data, event) => …)` and
  `current = applyLiveEdit(current, event)`:** the first filters by document and catches a late
  subscriber up, the second replaces the data and the `links`, `references` and `assets` it points to.
  `on` and `onChange` get every document's events. Call the returned function on unmount.
- **Edits are drafts.** A preview rendered on a server fetches with `version: 'draft'` and a Preview
  token, which stays there. A browser-only page keeps its Public token: the editor sends the draft
  when it connects.
- **The editor frames your site** and loads `<origin>/scripts/sync-v1.js` into it: no
  `X-Frame-Options`, and the Localess origin in CSP `frame-ancestors` and `script-src`.
- **`isIframe()` is `true` in any iframe**, not only the editor's. `window.localess.inEditor` tells
  you that the editor has answered.
- **The controller never throws:** it logs a failed script load, and the page renders as without sync.
  `loadLocalessSync()`, called without it, rejects: catch that.

## Docs

Open only the file the task needs.

| File | Read it to |
|---|---|
| `docs/editable.md` | mark blocks and fields as selectable in the editor; why clicks do nothing else there |
| `docs/sync.md` | turn live editing on; load the script; the sync controller; the environment URL; let the editor frame the site |
| `docs/events.md` | the events the editor sends; `applyLiveEdit`; their types; `window.localess` |
| `docs/testing.md` | test code that uses the package: fake the editor frame, reset state |
| `docs/api-reference.md` | look up every export |
