<br/>
<br/>
<img src="https://raw.githubusercontent.com/localess/localess/main/docs/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# @localess/live-preview

The framework-neutral bridge between your app and the [Localess](https://localess.app) Visual Editor: it loads the sync script, marks
elements as editable, and delivers editor events so a page re-renders as an author types.

Every framework package (`@localess/react`, `@localess/angular`, `@localess/vue`, `@localess/nuxt`, `@localess/svelte`, `@localess/astro`)
builds its live-editing support on this package and re-exports the parts you need, so **you usually don't install it directly**. Reach for
it when you're integrating a framework we don't ship, or wiring the Visual Editor into something custom.

**Zero external dependencies** — `@localess/model` is the only entry in `dependencies`. See
[ADR 013](https://github.com/localess/localess-js/blob/main/docs/decisions/013-live-preview-package.md).

## Requirements

- Node.js >= 24.0.0

Upgrading from 4.x? Follow the [upgrade guide](https://github.com/localess/localess-js/blob/main/UPGRADING.md).

## Installation

```bash
# npm
npm install @localess/live-preview

# yarn
yarn add @localess/live-preview

# pnpm
pnpm add @localess/live-preview
```

---

## Marking content editable

The Visual Editor maps a click in the preview back to a block using two data attributes. `localessEditable()` produces them from any content
block, and `localessEditableField()` marks an individual field:

```ts
import { localessEditable, localessEditableField } from '@localess/live-preview';

localessEditable(data);
// → { 'data-ll-id': '9cf406ab-…', 'data-ll-schema': 'Page' }

localessEditableField<Page>('title');
// → { 'data-ll-field': 'title' }
```

Both return plain attribute objects, so they spread into whatever your framework uses — `{...localessEditable(data)}` in JSX and Astro,
`v-bind` in Vue, `use:`/spread in Svelte.

`localessEditableField<T>` is typed against your content type and excludes `_id`/`_schema`, so a typo or a non-field key is a compile error
rather than an attribute the editor silently ignores.

---

## Receiving editor events

`createSyncController()` returns an independent controller that loads the sync script and manages subscriptions:

```ts
import { applyLiveEdit, createSyncController } from '@localess/live-preview';

const sync = createSyncController();

// Once, at startup, with a flag that is true on the preview deployment only.
// A load failure is logged, never thrown — the app still works without live editing.
sync.init(origin, enableSync);

await sync.ready();

// Each returns an unsubscribe function — also safe to call before the script has loaded.
// The edits (`input`/`change`) of one document; other documents on the page are ignored.
// Rendering the edited `data` alone would keep the old links, references and assets.
let current = content;
const unsubscribe = sync.onDocument(content.id, (_data, event) => {
  current = applyLiveEdit(current, event);
  render(current);
});

sync.on(['save', 'publish', 'unpublish'], event => {
  // Refetch, revalidate, whatever your framework needs
});
```

| Member                             | Purpose                                                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `init(origin, enableSync, debug?)` | Records the flag and starts loading the script when enabled                                                                                                  |
| `isEnabled()`                      | `true` only when sync is on **and** usable here — in a browser, inside the editor iframe. Callers need no further environment checks                         |
| `isConfigured()`                   | The raw flag without the browser/iframe gating, for passing down from a server component                                                                     |
| `isDebug()`                        | The `debug` flag passed to `init`, which turns on the script's own messages                                                                                  |
| `ready()`                          | Resolves once the script has loaded, or immediately when sync is off                                                                                         |
| `on(event, cb)`                    | Subscribe to one or more editor events. No-op when sync is unusable                                                                                          |
| `onChange(cb)`                     | Subscribe to `change` and `input`                                                                                                                            |
| `onDocument(documentId, cb)`       | Subscribe to `change` and `input` for one document; `cb(data, event)` receives the edited data, and a late subscriber is called at once with the latest edit |

**Events:** `input`, `change`, `save`, `publish`, `unpublish`, `enterSchema`, `hoverSchema`, `leaveSchema`, `pong`.

### Why a factory, not a singleton

`createSyncController()` is deliberately a factory. React's App Router bundles Server and Client Components into **separate module graphs**,
so each graph needs its own instance — a module-level singleton would be wrong in exactly the environment where live editing matters most.

If you only need the script loaded and nothing else, `loadLocalessSync(origin)` does that on its own and is safe to call more than once.

---

## Environment helpers

```ts
import { isBrowser, isIframe, isServer } from '@localess/live-preview';

isBrowser(); // typeof window !== 'undefined'
isServer(); // typeof window === 'undefined'
isIframe(); // in a browser, and not the top-level window
```

Live editing is only meaningful when the page is running inside the Visual Editor's iframe, which is what `isIframe()` establishes and what
`isEnabled()` folds in for you.

---

## Documentation

| File                                        | Covers                                                                                         |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [editable.md](./docs/editable.md)           | `localessEditable`, `localessEditableField`, and putting them on elements                      |
| [sync.md](./docs/sync.md)                   | Turning live editing on, the sync controller, `loadLocalessSync`, the headers the editor needs |
| [events.md](./docs/events.md)               | The events the editor sends, their types, `window.localess`                                    |
| [testing.md](./docs/testing.md)             | Testing code that uses the package: faking the editor frame, resetting state                   |
| [api-reference.md](./docs/api-reference.md) | Every export                                                                                   |

Guides on the Localess website: [Visual Editor](https://localess.app/docs/visual-editor),
[Visual Editor without a framework](https://localess.app/docs/frameworks/node/visual-editor).

## AI coding agents

This package ships its documentation for AI coding agents: [`AGENTS.md`](./AGENTS.md) (rules and an index) and [`docs/`](./docs) (one file
per topic). They describe the version you installed. Agents do not search `node_modules` on their own, so in your app's folder run:

```bash
npx @localess/cli agents-md
```

It copies the rules and the doc index of each installed `@localess/*` package into your project's `AGENTS.md`, and makes `CLAUDE.md` import
it for Claude Code. Run it again after upgrading, or check it in CI with `--check`. It replaces the `SKILL.md` of 4.x, which is no longer
shipped: remove an `@node_modules/@localess/live-preview/SKILL.md` line from your agent instructions.

## Related

- [`@localess/model`](../model) — the content types these helpers are typed against
- Framework integrations: [react](../react), [angular](../angular), [vue](../vue), [nuxt](../nuxt), [svelte](../svelte), [astro](../astro)

## License

[MIT](./LICENSE) © [Lessify](https://github.com/Lessify)
