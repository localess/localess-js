# Contributing to @localess/angular

## Overview

`@localess/angular` is a single unified Angular library built with ng-packagr — one entry point, `@localess/angular`, usable identically in
SSR and pure client-side-rendered apps. There is no browser/server split: components, directives, and pipes are platform-agnostic, and there
are two providers: `provideLocaless()` sets up rendering and takes no token, and `provideLocalessClient({ token })` creates the client (in
`app.config.server.ts` with server rendering, so no token reaches the browser; in `app.config.ts`, with a Public token, in a browser-only
app only). Nothing that only renders may inject `LocalessClientService`: asset URLs come from `LocalessAssetService`.

**`src/models/index.ts`, `src/utils/index.ts`, and `src/services/client.service.ts` are the only internal files allowed to import from
`@localess/client` directly** (the first two are likewise the only internal importers of `@localess/live-preview`). Each has one job:

- `models/index.ts` — every `@localess/client` **type** the package needs (`ContentFetchParams`, `LinksFetchParams`,
  `LocalessClientOptions`, `TranslationFetchParams`), plus the `@localess/live-preview` event types (`EventToAppOf`, `EventToAppType`,
  `LiveEdit`), type-only (`export type { ... }`). It also re-exports the `@localess/richtext` model types (`LocalessRichTextInput`,
  `LocalessRichTextNode`, …). `@localess/model` types never pass through here: it holds types only, so every file imports them straight from
  `@localess/model`, and `public-api.ts` re-exports them all with `export type * from '@localess/model'`. The only runtime values here are
  the error classes `LocalessApiError` and `LocalessNetworkError`, which `LocalessPageState` throws; `public-api.ts` exports them by name,
  since its `export type *` of this file would otherwise make them types.
- `utils/index.ts` — every plain **function** the package needs: `buildAssetQueryString`, `localessAssets`, `localessTokenProblem` and
  `logLocalessConfig` from `@localess/client`, `applyLiveEdit`, `isBrowser`, `isIframe`, and `loadLocalessSync` from
  `@localess/live-preview` (ADR 013), and `findLink`, `findReference`, `findAsset` from `@localess/model` (the only file importing its
  helpers; its types are imported anywhere). Not `localessClient` — see below.
- `services/client.service.ts` (`LocalessClientService`) — the one place that calls `localessClient(...)`, Angular's DI-shaped equivalent of
  the singleton `client.ts`/`core/client.ts` file the other framework packages use. `localessClient` is a callable factory, not a type or a
  stateless helper, so it's imported here directly rather than re-exported through `models` or `utils`.

Every other file — components, directives, pipes, providers, other services — imports the `@localess/client` types/values it needs through
`../models`, `../utils`, or (rarely; usually only `LocalessClientService` itself needs `localessClient`) `../services/client.service`
instead (relative path per file depth). When a new file needs something from `@localess/client` that none of the three re-exports yet, add
it to whichever matches. This keeps the client-package boundary auditable at three files instead of scattered across every
service/component/directive/pipe.

The one sanctioned exception is `src/public-api.ts`'s `export * from '@localess/client'` — this package's unified-entry-point design
intentionally re-exports the full `@localess/client` surface to consumers, so leave that pass-through as-is; it is not subject to the rule
above. It also re-exports the Visual Editor names from `@localess/live-preview` by name: those take precedence over the deprecated
re-exports of the same names in `@localess/client`, so consumers of this package get no deprecation warning and keep the names when the
client drops them.

The same discipline applies to `@localess/richtext` (ADR 007): **`src/pipes/rich-text.pipe.ts` and
`src/components/localess-rich-text.component.ts` are the only files allowed to import `@localess/richtext` values** (`renderRichTextToHtml`
and `buildRichTextTree`, plus the types they need; `rich-text.pipe.ts` also re-exports `escapeAttr`, `escapeHtml`, and `sanitizeUrl` to
consumers); `src/models/index.ts` re-exports the richtext model **types** (`LocalessRichTextDocument`, `LocalessRichTextInput`,
`LocalessRichTextMark`, `LocalessRichTextNode`) for everything else, and `src/models/rich-text.ts` builds the type of the `components` input
and the tree types from them.

`ll-rich-text` renders `buildRichTextTree`'s result through the internal directives in `src/directives/rich-text-nodes.directive.ts`, which
`public-api.ts` does not export:

- **One `ng-template` per tag, picked by name.** Angular has no dynamic tags. A `@switch` over them hydrates too, but leaves a comment in
  the DOM for every `@case` of every node: 54,612 nodes for 900 elements, against 4,250. A new tag in the render maps needs a template; a
  test compares them, and until then the element's content renders without it.
- **Children go to a component as a `TemplateRef` input.** With hydration on, the server throws NG0503 for a component created with
  `projectableNodes`.
- **Views are reused by index**, so a component keeps its state through live edits.
- **No whitespace inside the tag templates**, `pre` above all: the template is `prettier-ignore`d.

Quick audit:
`grep -rn "from '@localess/client'\|from '@localess/richtext'\|from '@localess/live-preview'" src --include=*.ts --exclude=*.test.ts` should
list only `models/index.ts`, `utils/index.ts`, `services/client.service.ts`, `pipes/rich-text.pipe.ts`, `models/rich-text.ts` (types),
`components/localess-rich-text.component.ts`, and `public-api.ts`.

## The configuration message

`provideLocaless()` prints the part about rendering and `provideLocalessClient()` the client's, each from an app initializer, not when it is
called, and from the injector: in an SSR app both configurations may call `provideLocalessClient()`, and only the injector knows which
options won. Both initializers print the same text, which `logLocalessConfig` shows once. `isDevMode()` tells it whether the app is in
development: Angular's server build leaves `NODE_ENV` to the environment. It prints nothing in a worker thread: `ng build` prerenders in one
per processor core.

## Build

```bash
# From monorepo root
npm run build:angular

# Or directly from packages/angular/
npx ng build localess-angular
```

Output goes to `packages/angular/dist/`. Required before running `playgrounds/angular-ssr`.

## Adding a Component

1. Create `packages/angular/src/components/<name>.component.ts` (standalone, `ll-` selector prefix, signal inputs via `input()` /
   `input.required()`)
2. Export from `packages/angular/src/public-api.ts`
3. Document it in `docs/components.md` and `docs/api-reference.md` (see "Agent docs" below)

Components meant to be registered in the `withLocalessComponents()` registry must extend `SchemaComponent`
(`src/components/schema.component.ts`) — `AnySchemaComponent` (`src/localess.components.ts`) types every registry entry and the fallback,
and `LocalessComponentDirective` sets the `data`/`links`/`references`/`assets` inputs that base class declares.

## Adding a Directive

1. Create `packages/angular/src/directives/<name>.directive.ts` (standalone; attribute selectors use the `ll` prefix, e.g. `[llContent]`,
   `[llComponent]`)
2. Export from `packages/angular/src/public-api.ts`
3. Document it in `docs/components.md` and `docs/api-reference.md`

## Adding a Pipe

1. Create `packages/angular/src/pipes/<name>.pipe.ts` (standalone; pipe names use the `ll` prefix, e.g. `llAsset`, `llRichText`)
2. Export from `packages/angular/src/public-api.ts`
3. Document it in the topic file it belongs to (`docs/content-helpers.md` for the current pipes) and `docs/api-reference.md`

## Adding a Service

1. Create `packages/angular/src/services/<name>.service.ts` (`@Injectable()` without `providedIn` — services are registered by
   `provideLocaless()`)
2. If it needs `@localess/client` access, inject `LocalessClientService` rather than calling `localessClient()` directly
3. Register it in `provideLocaless()` (`packages/angular/src/localess.providers.ts`) if it should be available without the consumer
   registering it themselves — that's where `LocalessClientService`, `LocalessAssetService`, `LocalessTranslationService`,
   `LocalessContentService`, `LocalessSyncService`, and `LocalessComponentResolver` are registered today
4. Export from `packages/angular/src/public-api.ts`
5. Document it in the topic file it belongs to and `docs/api-reference.md`

Content-fetching methods belong on `LocalessContentService`, which passes each call through the loader of `injectLoader()`, with a key from
`stateKey()` (`src/services/transfer-state.ts`; `LocalessTranslationService` does the same). On the server the result is written to
`TransferState`. In the browser a present key is read and removed; after that a browser with a client fetches, and one without reads the
value from the page being navigated to (`LocalessPageState`). A new fetch method must go through it rather than calling
`LocalessClientService` directly, or it rejects in the browser of every app that keeps its token on the server.

Every fetching method of `LocalessClientService` goes through its private `run()`: the call runs outside the Angular zone, inside a
`PendingTasks` task that is removed in a `setTimeout` after the call settles. A new fetching method must do the same. Outside the zone, the
timers Node's `fetch` keeps after a response (a 3-second one) no longer hold server rendering; the task keeps the application unstable until
the fetch settles, and the `setTimeout` until the caller has used the result (written `TransferState`, set a signal).

## Adding an Option

To `provideLocaless()`, for what rendering needs:

1. Add the field to `LocalessConfig` (`src/localess.config.ts`; `LocalessOptions` is the same type)
2. Copy it into `config` in `provideLocaless()` (`src/localess.providers.ts`), which names each field so that a `token` in a shared object
   does not get in
3. Update its options table in `docs/setup.md`

`provideLocalessClient()` takes every option of `localessClient()` but `origin` and `spaceId`, so a new one needs its row in `docs/setup.md`
only.

## Upstream Changes

If `@localess/client` adds or removes a public API method or type:

1. Update `LocalessClientService` (`packages/angular/src/services/client.service.ts`) and any service that uses it
2. Rebuild: `npm run build:angular`
3. Update the docs that describe the changed surface

## Agent docs

The user-facing reference ships in the package: `AGENTS.md` (rules and a doc index) and `docs/*.md` (one file per topic), copied into
`dist/` by `ng-package.json`'s `assets` (ADR 014). The part of `AGENTS.md` from its first `## ` heading stays under 4096 bytes:
`localess agents-md` copies it into users' projects. A new doc file goes in the `AGENTS.md` index and the README's documentation table.
After `npm run build:angular`, check with:

```bash
node scripts/verify-agent-docs.mjs angular   # from the monorepo root
```

It fails on a broken link or anchor, a doc missing from the index, the byte budget, or an export the docs never mention.
