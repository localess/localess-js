# Editor events

The Visual Editor sends events to the previewed page through the sync script. Subscribe with the controller's `on`, `onChange` and
`onDocument` (`docs/sync.md`), or with `window.localess` directly.

| Event                          | Carries                           | When                                                                                      |
| ------------------------------ | --------------------------------- | ----------------------------------------------------------------------------------------- |
| `input`                        | `documentId`, `data`              | while a field is being typed in                                                           |
| `change`                       | `documentId`, `data`              | a field's value is confirmed; also the editor's state when it connects                    |
| `save`, `publish`, `unpublish` | `documentId`                      | the document is saved, published, unpublished                                             |
| `enterSchema`                  | `id`, `schema`, `field?`, `root?` | the editor opens a block in its form; `root: true` when it goes back to the document root |
| `hoverSchema`                  | `id`, `schema`, `field?`          | the editor's cursor hovers a block                                                        |
| `leaveSchema`                  |                                   | the cursor leaves a block                                                                 |
| `pong`                         |                                   | the editor answers the script's handshake                                                 |

`documentId` is the `id` of the `Content` the API returned (not the `_id` of a block). `data` is the whole edited `data` of that document,
typed `any`: cast it to your generated type. `id` and `schema` in `enterSchema` and `hoverSchema` are a block's `_id` and `_schema`, as in
`localessEditable`.

The script highlights the selected and hovered blocks itself; handle `enterSchema` and `hoverSchema` only to do something more, such as
scrolling a carousel to the selected slide.

## Applying edits

```typescript
sync.onDocument(content.id, (data: Page) => render(data));

sync.on(['save', 'publish', 'unpublish'], event => {
  // the draft was saved or the published version changed: refetch if the page shows more than data
});
```

`onDocument` is the one to use for content: `on('change')` and `onChange` receive the edits of every document the editor has open, so a page
that renders several documents would apply one document's data to another.

## Types

| Type              | Is                                                                              |
| ----------------- | ------------------------------------------------------------------------------- |
| `EventToAppType`  | the union of the event names                                                    |
| `EventToApp`      | the union of the events, each with its fields                                   |
| `EventToAppOf<T>` | the events whose name is in `T`: `EventToAppOf<'input' \| 'change'>` has `data` |
| `EventCallback`   | `(event: EventToApp) => void`                                                   |
| `Unsubscribe`     | `() => void`: removes a subscription; safe to call more than once               |
| `LocalessSync`    | the type of `window.localess`                                                   |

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
