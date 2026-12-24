# Exports

One entry point: `@localess/live-preview`.

```typescript
// Editable attributes (docs/editable.md)
export { localessEditable }; // (block: ContentDataSchema) => { 'data-ll-id', 'data-ll-schema' }
export { localessEditableField }; // <T>(name: field of T) => { 'data-ll-field' }

// Sync (docs/sync.md)
export { createSyncController }; // (sdk?: string) => SyncController
export type { SyncController }; // init, isEnabled, isConfigured, isDebug, ready, on, onChange, onDocument
export { loadLocalessSync }; // (origin: string, options?: LoadLocalessSyncOptions) => Promise<void>
export type { LoadLocalessSyncOptions }; // { debug?: boolean; sdk?: string }
export { isBrowser, isServer, isIframe }; // () => boolean

// Events (docs/events.md)
export { applyLiveEdit }; // <T>(document: Content<T>, edit: LiveEdit) => Content<T>
export type { LiveEdit }; // { data, links?, references?, assets? }: what 'input' and 'change' carry
export type { EventToAppType }; // 'save' | 'publish' | 'unpublish' | 'pong' | 'input' | 'change' | 'enterSchema' | 'hoverSchema' | 'leaveSchema'
export type { EventToApp }; // the union of the events, each with its fields
export type { EventToAppOf }; // <T extends EventToAppType> the events named in T
export type { EventCallback }; // (event: EventToApp) => void
export type { Unsubscribe }; // () => void
export type { LocalessSync }; // window.localess: on, onChange, off, version, inEditor
```

Importing the package also declares `window.localess?: LocalessSync` on `Window`.

## `SyncController`

| Member         | Signature                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------- |
| `init`         | `(origin: string, enableSync: boolean \| undefined, debug?: boolean) => void`                                  |
| `isEnabled`    | `() => boolean`                                                                                                |
| `isConfigured` | `() => boolean`                                                                                                |
| `isDebug`      | `() => boolean`                                                                                                |
| `ready`        | `() => Promise<void>`                                                                                          |
| `on`           | `<T extends EventToAppType>(event: T \| T[], callback: (event: EventToAppOf<T>) => void) => Unsubscribe`       |
| `onChange`     | `(callback: (event: EventToAppOf<'change' \| 'input'>) => void) => Unsubscribe`                                |
| `onDocument`   | `(documentId: string, callback: (data: any, event: EventToAppOf<'change' \| 'input'>) => void) => Unsubscribe` |

## Where else these names are exported

The framework packages re-export what their users need, so an app imports from its framework package. `@localess/client` re-exports the
attribute helpers, `loadLocalessSync`, the environment helpers and the event types too, deprecated: import them from here instead.
