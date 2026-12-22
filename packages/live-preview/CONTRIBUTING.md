# Contributing to `@localess/live-preview`

Browser-side Visual Editor bridge. Read `docs/decisions/013-live-preview-package.md` first — it explains why this is a package rather than
part of `@localess/client`, and why the origin is a parameter rather than configuration.

## Layout

```
src/
  platform.ts         isBrowser / isServer / isIframe — the editor-frame gate
  sync.ts             loadLocalessSync(origin)
  sync-controller.ts  createSyncController() — state + subscriptions
  editable.ts         data-ll-* attributes
  live-edit.ts        LiveEdit (what input/change carry), applyLiveEdit()
  events.ts           EventToApp union, LocalessSync, window augmentation
```

## Hard rules

- **Exactly one `dependencies` entry: `@localess/model`.** No `@localess/client` — that is the whole point of the package. No external npm
  dependencies.
- **No `node:*` imports.** Must run in browsers, Node, and edge runtimes.
- **`origin` stays a parameter.** Do not introduce a config object or a module-level origin. A caller always has the origin; taking it as an
  argument is what keeps this package free of the client.
- **`createSyncController` stays a factory.** Module-level state breaks React's split Server/Client module graphs.

## Adding to the event union

`EventToApp` mirrors what the Localess Studio sync script actually emits. Adding a variant here without the platform sending it produces a
type that cannot occur. Check `localess/src/app/.../sync` before extending it, and add the variant to `EventToAppType` too or `EventToAppOf`
cannot narrow it.

## Testing

```bash
npm test --workspace=@localess/live-preview
npm run build --workspace=@localess/live-preview
```

The package is ESM-only ([ADR 015](../../docs/decisions/015-esm-only-packages.md)): write relative imports with a `.js` extension
(`from './sync.js'`), which the `NodeNext` tsconfig enforces, and read the package version from `__LOCALESS_VERSION__`, never from an import
of `package.json`.

Environment-dependent behaviour must be faked at the environment level — spy on `window.top` for the iframe check and dispatch real
`load`/`error` events on `#localess-js-sync`. Mocking a re-export of `isIframe` from a consuming package does **not** reach the check inside
this package; several framework tests were doing exactly that and were asserting on a stubbed boolean instead of the code path. Remove the
`#localess-js-sync` tag and `window.localess` in `afterEach`: the shared load is reused only while its tag is in the page, so that resets
it. Do not add a test-only export for it; the public types are the API. The test file sets happy-dom's script fetch to a promise that never
settles: by default happy-dom fails every script load inside `appendChild`, which would put every test on the failed-load path.

## Agent docs

The user-facing reference ships in the package: `AGENTS.md` (rules and a doc index) and `docs/*.md` (one file per topic), both in
`package.json` `files` (ADR 014). The part of `AGENTS.md` from its first `## ` heading stays under 4096 bytes: `localess agents-md` copies
it into users' projects. Change the docs with the code: a new export, a new event, or a change to what the controller does. A new doc file
goes in the `AGENTS.md` index and the README's documentation table. After `npm run build:live-preview`, check with:

```bash
node scripts/verify-agent-docs.mjs live-preview   # from the monorepo root
```

It fails on a broken link or anchor, a doc missing from the index, the byte budget, or an export the docs never mention.
