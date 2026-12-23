# Visual Editor

The Localess Visual Editor opens your site in an iframe and sends edits to it through a sync script. That work happens in the browser, so it
is not this package's: use your framework package, which wires it up, or `@localess/live-preview` without one. Live editing needs a Preview
token on the server and `version: 'draft'` (`docs/setup.md`).

## The sync script URL: `syncScriptUrl`

```typescript
client.syncScriptUrl(); // 'https://my-localess.web.app/scripts/sync-v1.js'
```

For a server-rendered page that adds the `<script>` tag itself. Load it only when the page is inside the editor's iframe; `loadLocalessSync`
from `@localess/live-preview` does that check for you.

## Deprecated re-exports

These moved to `@localess/live-preview`. `@localess/client` still exports them so older code keeps working, and will drop them in a future
major. Import them from `@localess/live-preview`, or use your framework package's equivalents, in new code.

| Name                                                            | What it does                                                                                                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `loadLocalessSync(origin)`                                      | Adds the sync script to `<head>`; resolves once it has loaded. Does nothing on the server, outside an iframe, or when it is already loaded |
| `localessEditable(data)`                                        | Attributes that make a block selectable in the editor: `data-ll-id`, `data-ll-schema`                                                      |
| `localessEditableField<T>(name)`                                | The attribute that marks one field: `data-ll-field`                                                                                        |
| `isBrowser()`, `isServer()`, `isIframe()`                       | Where the code is running                                                                                                                  |
| `LocalessSync`                                                  | The type of `window.localess`, the script's API: `on`, `onChange`, `off`                                                                   |
| `EventToApp`, `EventToAppOf`, `EventToAppType`, `EventCallback` | Types of the events the editor sends (`input`, `change`, `save`, `publish`, …) and their callbacks                                         |

```typescript
// Before
import { localessEditable, loadLocalessSync } from '@localess/client';
// After
import { localessEditable, loadLocalessSync } from '@localess/live-preview';
```

They hold no token, so they are the only exports of `@localess/client` that are safe in the browser. Still, import them from
`@localess/live-preview`: a browser file that imports `@localess/client` is one edit away from calling `localessClient` with a Preview
token.
