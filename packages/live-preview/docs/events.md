# Editor events

The Visual Editor sends events to the previewed page through the sync script. Subscribe with the controller's `on`, `onChange` and
`onDocument` (`docs/sync.md`), or with `window.localess` directly.

| Event                          | Carries                                        | When                                                                                                                                                                            |
| ------------------------------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `input`                        | `documentId` and a `LiveEdit`                  | a field's value changes: the author types, or picks a link, a reference or an asset                                                                                             |
| `change`                       | `documentId` and a `LiveEdit`                  | a block is added, removed, duplicated or moved; also the editor's state when it connects                                                                                        |
| `save`, `publish`, `unpublish` | `documentId`                                   | the document is saved, published, unpublished                                                                                                                                   |
| `enterSchema`                  | `id`, `schema`, `field?`, `root?`, `readOnly?` | the editor opens a block in its form; `root: true` when it goes back to the document root; `readOnly: true` when the user can only view the document (Localess 5.2.0 and later) |
| `hoverSchema`                  | `id`, `schema`, `field?`                       | the cursor is over a block, or one of its fields, in the editor's form                                                                                                          |
| `leaveSchema`                  |                                                | the cursor leaves a block                                                                                                                                                       |
| `pong`                         |                                                | the editor answered the sync script, once per page load                                                                                                                         |

`documentId` is the `id` of the `Content` the API returned (not the `_id` of a block). `data` is the whole edited `data` of that document,
typed `any`: cast it to your generated type. The rest of the `LiveEdit` is `links`, `references` and `assets`: what that `data` points to
(below). `id` and `schema` in `enterSchema` and `hoverSchema` are a block's `_id` and `_schema`, as in `localessEditable`.

The script highlights the selected and hovered blocks itself; handle `enterSchema` and `hoverSchema` only to do something more, such as
scrolling a carousel to the selected slide.

## Applying edits

```typescript
let current = content; // Content<Page>, as fetched

sync.onDocument(content.id, (_data, event) => {
  current = applyLiveEdit(current, event);
  render(current); // its data, links, references and assets
});

sync.on(['save', 'publish', 'unpublish'], event => {
  // the draft was saved or the published version changed: refetch if the page shows other documents too
});
```

`onDocument` is the one to use for content: `on('change')` and `onChange` receive the edits of whichever document the editor has open, so a
page that shows several documents would apply them to the wrong one.

Handle `input` and `change` the same way: both carry the whole `data`. `publish` publishes what was last saved, so an edit that was not
saved is not in it.

### `applyLiveEdit(document, edit)`

An author who points a button to another document, picks a reference or swaps an image changes ids in `data`. The maps the page fetched
(`content.links`, `content.references`, `content.assets`) do not hold the new ones, so rendering the new `data` with the old maps gives
`/not-found` links and missing references. The editor sends each edit with the maps for its `data`, as a draft fetch in the same locale
answers them, and `applyLiveEdit` returns the document with both replaced. It changes neither argument.

- **Only the maps the page asked for.** A map is replaced when `document` has it. Localess answers a map that was asked for even when it is
  empty (`{}`), so a missing one means the fetch had no `resolveLink`, `resolveReference` or `resolveAsset`. It stays missing, and the
  editor shows the same broken link visitors would see.
- **Apply each edit to the result of the last one**, not to the fetched document. The editor leaves the three maps out of an edit when it
  could not read them, and the document then keeps those it has.

Rendering `data` alone is enough for a page that uses none of the three maps.

## Types

| Type              | Is                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `EventToAppType`  | the union of the event names                                                                                                   |
| `EventToApp`      | the union of the events, each with its fields                                                                                  |
| `EventToAppOf<T>` | the events whose name is in `T`: `EventToAppOf<'input' \| 'change'>` has `data`                                                |
| `LiveEdit`        | what `input` and `change` carry besides `documentId`: `{ data: any; links?: Links; references?: References; assets?: Assets }` |
| `EventCallback`   | `(event: EventToApp) => void`                                                                                                  |
| `Unsubscribe`     | `() => void`: removes a subscription; safe to call more than once                                                              |
| `LocalessSync`    | the type of `window.localess`                                                                                                  |

Subscribing narrows the callback's event to the names given:

```typescript
sync.on(['input', 'change'], event => event.data); // event: EventToAppOf<'input' | 'change'>
```

## `window.localess`

The sync script installs it once it has loaded; the package declares it on `Window` as `LocalessSync | undefined`.

| Member                  | Is                                                          |
| ----------------------- | ----------------------------------------------------------- |
| `on(events, callback)`  | subscribes; returns an `Unsubscribe`                        |
| `onChange(callback)`    | subscribes to `input` and `change`                          |
| `off(events, callback)` | removes a callback added with `on` or `onChange`            |
| `version`               | the script's generation, `'v1'` for `sync-v1.js`            |
| `inEditor`              | `false` until the editor answers the handshake, then `true` |

Prefer the controller: it waits for the script, does nothing outside the editor, and filters by document.
