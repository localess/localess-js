# @localess/live-preview — contributor notes

The browser side of the Visual Editor: the `data-ll-*` attribute helpers, the sync script loader, the sync controller every framework
package builds on, and the editor event types. Extracted from `@localess/client`, which holds no browser-only code. **Exactly one
dependency, `@localess/model`**; runs in browsers, Node and edge runtimes. Built with Vite in library mode, one entry, ESM-only
([ADR 015](decisions/015-esm-only-packages.md)). See [ADR 013](decisions/013-live-preview-package.md) for the why.

**The user-facing reference is not here.** It ships inside the npm package and lives in
[`packages/live-preview/docs/`](../packages/live-preview/docs), indexed by
[`packages/live-preview/AGENTS.md`](../packages/live-preview/AGENTS.md) (ADR 014). Change the API docs there, not in this file, so there is
one copy:

| Topic                                                                         | File                                                                 |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `localessEditable`, `localessEditableField`                                   | [`editable.md`](../packages/live-preview/docs/editable.md)           |
| Turning sync on, the controller, `loadLocalessSync`, environment helpers, CSP | [`sync.md`](../packages/live-preview/docs/sync.md)                   |
| The event union, its types, `window.localess`                                 | [`events.md`](../packages/live-preview/docs/events.md)               |
| Faking the editor frame, resetting state between tests                        | [`testing.md`](../packages/live-preview/docs/testing.md)             |
| Every export                                                                  | [`api-reference.md`](../packages/live-preview/docs/api-reference.md) |

`node scripts/verify-agent-docs.mjs live-preview` (after `npm run build:live-preview`) fails when a link or anchor breaks, a doc file is
missing from the index, the inlined part of `AGENTS.md` goes over 4096 bytes, or an export is not mentioned anywhere in the docs.

The layout and the rules for extending the event union are in
[`packages/live-preview/CONTRIBUTING.md`](../packages/live-preview/CONTRIBUTING.md).

## Design decisions

- **`origin` is a parameter, not configuration.** The script is served by the Localess deployment itself (`<origin>/scripts/sync-v1.js`), so
  it always matches the server the app talks to. Every caller already has the origin; taking it as an argument is what keeps the package
  free of a config object and of `@localess/client`.
- **`createSyncController` is a factory.** React's App Router bundles Server and Client Components into separate module graphs, each needing
  its own instance; `isConfigured()` exists so a server component can pass the raw flag down as a prop. A module-level singleton would be
  wrong exactly where live editing matters most.
- **The script load is module state.** A page has one script, so concurrent callers (React Strict Mode's double effect, two controllers)
  share one promise in `sync.ts`. It once resolved as soon as a `<script>` tag existed, before it had loaded, so `window.localess` was read
  too early. It is shared only while its tag is in the page: a removed tag (a test's cleanup, a router that replaces `<head>`) means the
  next call loads again. That replaced the `@internal` `resetSyncForTest()`, as `init(origin, false)` replaced the controller's `reset()`,
  so no test-only member is in the public types.
- **The last `init` wins.** A falsy flag turns sync off rather than being ignored, as the framework packages' `defineLocaless` promises for
  the rest of their state ("calling it again overwrites"). Turning off removes the controller's subscriptions (each registers its
  unsubscribe in a set) and its edit tracking. A counter of `init` calls keeps a load that finishes after a newer `init` from tracking edits
  twice, or at all once sync is off.
- **One rule for applying an edit.** Every framework's `LocalessDocument` merges an edit into its document with `applyLiveEdit`, so what
  happens to `links`, `references` and `assets` is decided once. A map the fetched document lacks is never added: Localess 5 answers a map
  that was asked for as `{}` when it is empty, so a missing one means the page forgot the `resolve*` flag, and the preview must show that.
- **Late subscribers catch up.** The editor sends its current state as a `change` when the preview connects. The controller registers one
  `onChange` listener when the script has loaded, before any subscriber can attach, and keeps the latest edit per `documentId`; `onDocument`
  replays it to a new subscriber. A `pong` (a new connection) clears the map.
- **Failures are logged, never thrown.** `init` catches a failed load (`console.error`), and `ready()` never rejects, so an app works
  without live editing. `loadLocalessSync` itself rejects, removes the failed tag and forgets the shared promise, so the next call (a
  remount, another `init`) loads again. The failure may come inside `appendChild` (happy-dom with script loading off does that) or later
  (browsers), and both are handled.
- **Tests in happy-dom make script fetches wait.** Left at its defaults, happy-dom fails every script load inside `appendChild`, so a test
  would only ever see the failure path. The test files that read the sync script tag (here, in `@localess/vue` and in `@localess/angular`,
  whose test builder picks happy-dom) set its fetch interceptor to a promise that never settles and dispatch `load` or `error` themselves.
- **The SDK reports itself.** `data-sdk="<sdk>@<version>"` on the script tag uses this package's version (all `@localess/*` packages are
  released together); each framework package passes its own name to `createSyncController`. The version is `__LOCALESS_VERSION__`, which
  `define` in `vite.config.mts` replaces at build time (declared in `src/version.d.ts`): an ES module can import `package.json` only whole,
  and the bundle would carry all of it.

## Who uses what

Each framework package imports `@localess/live-preview` only from its sanctioned models and utils files (CLAUDE.md rule 7) and re-exports
the helpers its users need. `@localess/client` re-exports the attribute helpers, `loadLocalessSync`, the environment helpers and the event
types, deprecated, so 4.x imports keep working until the next major.
