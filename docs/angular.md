# @localess/angular — contributor notes

Angular integration for Localess: `provideLocaless()`, content and translation services with `TransferState` hydration, the component
registry, `<ll-document>` and `[llComponent]`, pipes, directives, rich text, the `IMAGE_LOADER` for `NgOptimizedImage`, and Visual Editor
sync. One entry point, no `/browser` or `/server` split. Peer dependencies: Angular `>=22.0.0 <23.0.0`, built with Angular 22 and TypeScript
6 (an app must run the Angular version a library was built with, or newer).

**The user-facing reference is not here.** It ships inside the npm package and lives in
[`packages/angular/docs/`](../packages/angular/docs), indexed by [`packages/angular/AGENTS.md`](../packages/angular/AGENTS.md) (ADR 014).
Change the API docs there, not in this file, so there is one copy:

| Topic                                                                                               | File                                                                |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Angular CLI: SSR, SSG, SPA                                                                          | [`angular-cli.md`](../packages/angular/docs/angular-cli.md)         |
| AnalogJS: SSR, SSG, SPA                                                                             | [`analog.md`](../packages/angular/docs/analog.md)                   |
| Tokens, `provideLocaless()`, `provideLocalessClient()`, `withLocalessComponents()`, generated types | [`setup.md`](../packages/angular/docs/setup.md)                     |
| `LocalessContentService`, `TransferState`, missing pages, translations, `LocalessClientService`     | [`fetching.md`](../packages/angular/docs/fetching.md)               |
| `<ll-document>`, `[llComponent]`, `SchemaComponent`, editor attributes                              | [`components.md`](../packages/angular/docs/components.md)           |
| Live editing, drafts, CSP, `LocalessSyncService`, `localessSyncEvent`                               | [`visual-editor.md`](../packages/angular/docs/visual-editor.md)     |
| Links, references, assets, `NgOptimizedImage`, rich text                                            | [`content-helpers.md`](../packages/angular/docs/content-helpers.md) |
| Every export                                                                                        | [`api-reference.md`](../packages/angular/docs/api-reference.md)     |

The docs are organised by framework first, then by kind of app: SSR, SSG, SPA. What both frameworks share stays in the other files, linked
from there.

The package is built by ng-packagr into `packages/angular/dist`, which is what is published. The agent docs reach it as `assets` in
`ng-package.json`, and `node scripts/verify-agent-docs.mjs angular` (after `npm run build:angular`) reads the exports from `dist/`. It fails
when a link or anchor breaks, a doc file is missing from the index, the inlined part of `AGENTS.md` goes over 4096 bytes, or an export is
not mentioned anywhere in the docs. The names re-exported with `export * from '@localess/client'` are documented by `@localess/client`.

## Build and playgrounds

```bash
npm run build:angular   # ng-packagr, via the Angular CLI; the playgrounds read dist/
npm test --workspace=@localess/angular
```

| Playground                | Tooling                             | Output                                                          |
| ------------------------- | ----------------------------------- | --------------------------------------------------------------- |
| `playgrounds/angular-ssr` | Angular CLI, `outputMode: "server"` | `browser/` and a Node/Express `server/` bundle                  |
| `playgrounds/angular-ssg` | Angular CLI, `outputMode: "static"` | `browser/` only                                                 |
| `playgrounds/angular-spa` | Angular CLI, no SSR, no `zone.js`   | `browser/` only, with a Public token in it                      |
| `playgrounds/analog-ssr`  | AnalogJS (Vite and Nitro)           | `dist/analog/public` and a Nitro server in `dist/analog/server` |
| `playgrounds/analog-ssg`  | AnalogJS, `static: true`            | `dist/analog/public` only                                       |
| `playgrounds/analog-spa`  | AnalogJS, `ssr: false`, no Nitro    | `dist` only, with a Public token in it                          |

`npm run start:angular-ssr`, `start:angular-ssg`, `start:angular-spa`, `start:analog-ssr`, `start:analog-ssg` and `start:analog-spa` run
them. The Analog playgrounds alias `@localess/angular` to `packages/angular/dist` in `vite.config.ts`; an app installing from npm needs no
alias.

## Source layout

| Path                         | What it is                                                                                                       |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `src/public-api.ts`          | The entry point; re-exports all of `@localess/client` and every `@localess/model` type                           |
| `src/localess.providers.ts`  | `provideLocaless()` (the providers, the `IMAGE_LOADER`, the deferred sync load) and `provideLocalessClient()`    |
| `src/localess.config.ts`     | `LOCALESS_CONFIG`, `LOCALESS_CLIENT_CONFIG`, `LOCALESS_SYNC_READY`, `LOCALESS_LATEST_EDITS`                      |
| `src/localess.components.ts` | `withLocalessComponents()`, the registry tokens and types                                                        |
| `src/services/`              | `LocalessClientService` (the one `localessClient()` call), content, translation, asset, sync, component resolver |
| `src/components/`            | `SchemaComponent`, `LocalessDocument`, `LocalessRichText`                                                        |
| `src/directives/`            | `[llComponent]`, `[llContent]` and the marker directives                                                         |
| `src/pipes/`                 | `llAsset`, `llLink`, `llRichText`, `llSafeHtml`                                                                  |
| `src/models/`, `src/utils/`  | The type and function boundaries to the root packages (CLAUDE.md rule 7)                                         |

Import boundaries and the step-by-step for adding a component, directive, pipe, service or option are in
[`packages/angular/CONTRIBUTING.md`](../packages/angular/CONTRIBUTING.md).

## Design decisions

- **Rendering and fetching are two providers** (ADR 001). `provideLocaless()` takes no token, `provideLocalessClient()` does, and reads the
  space from `LOCALESS_CONFIG`. With server rendering, the client is in `app.config.server.ts` alone, so the browser has none:
  `LocalessClientService` injects without one and rejects each fetch, since the services must still inject there.
- **Without a client, the browser reads the next page's content from the next page** (`LocalessPageState`). Angular runs resolvers in the
  browser on a `routerLink` navigation and has no data request of its own, as Next.js, Nuxt and SvelteKit do. But each page it renders
  carries the server's `TransferState` in `<script id="ng-state">`, so the browser requests that page from the site and reads the value
  under the same key. It works for a server and for prerendered files, with the Angular CLI and Analog, with no endpoint in the app, and
  shows drafts where the server does. The cost is a whole page per navigation, instead of its data alone.
  - The URL is that of the router's current navigation, since the address bar changes only once resolvers are done; between navigations it
    is the address. That is why `@angular/router` is a peer dependency. It is injected on the first read, so an app without routes does not
    create it.
  - One request per navigation, by its id: a page read again later is requested again. A `5xx` or a failed request is not kept.
  - The state is found with a regular expression, not `DOMParser`, whose `parseFromString` a Trusted Types policy blocks. Angular escapes
    every `<` in it.
  - A page's `404` rejects as a `LocalessApiError`, so an app handles a missing document in one way.
- **Asset URLs need no client.** `LocalessAssetService`, the `llAsset` pipe, `SchemaComponent.assetUrl()` and rich text images build them
  with `localessAssets()` from `@localess/client`, so they work in a browser without a token.
- **One client per `provideLocalessClient()` call per server process.** Angular bootstraps a new application, with a new injector, for every
  request and prerendered page, so a client created per `LocalessClientService` cached nothing between requests: Angular SSR made about
  twice the requests of the other frameworks. On the server, `LocalessClientService` takes the client from a `WeakMap` keyed by the
  `LOCALESS_CONFIG` and `LOCALESS_CLIENT_CONFIG` objects, which the two providers build once when the configuration files load. No token is
  part of a key, and a config built per request gets its own client, collected with it. The browser keeps one client per app, so TestBed
  tests do not share a cache.
- **Fetches run outside the Angular zone, in a `PendingTasks` task** (`LocalessClientService.run()`). Inside the zone, Node's `fetch` left a
  3-second timer behind each response, and SSR waits for the zone to be stable, so every server-rendered or prerendered page took about 3
  seconds more. The task keeps SSR waiting for the fetch, with zone.js or without it, and is removed in a `setTimeout`, after the caller's
  continuation has written `TransferState` or set its signal.
- **`TransferState` in `LocalessContentService` and `LocalessTranslationService`, not in `LocalessClientService`.** Both go through
  `injectLoader()` in `src/services/transfer-state.ts`. The server writes each result under a key built from the method and all its
  arguments (`stateKey`: the slug or id, then the params with `undefined` and `signal` dropped and keys sorted), so one slug in two locales
  is two values. Only the browser reads a key, once, and removes it, so later navigations load it again; the server never reads one, and
  relies on the client's cache for repeated reads. Translations use the same key, `['translations', locale]` and the params.
- **The sync script loads after `ApplicationRef.whenStable()`**, through `provideAppInitializer`, never at bootstrap. The script of Localess
  5 also watches for `[data-ll-id]` elements that appear later; before that, `[llComponent]` recreating server-rendered DOM once a lazy
  loader resolved left late-rendered blocks unclickable. `LocalessComponentResolver` wraps each lazy loader in a `PendingTasks` task, so
  `whenStable()` waits for it under zoneless change detection too, and SSR serialization waits for lazily registered components.
- **`LOCALESS_LATEST_EDITS` replays the latest edit to a late `onDocument` subscriber**: the editor sends its state as a `change` when the
  preview connects, often before a lazily loaded document subscribes. `provideLocaless()` records edits from the moment the script loads,
  and clears them on `pong` (a new connection).
- **`[llComponent]` sets `locale` only on a component that declares it** (`reflectComponentType`), because `setInput` throws on an unknown
  input and components written before `locale` existed must keep rendering.
- **The `IMAGE_LOADER` rewrites only Localess asset URLs**, matched on the origin with trailing slashes stripped (as `@localess/client`
  builds them), under `/api/cdn/v1/` and the pre-5.0 `/api/v1/` alias. It sends Angular's width, never its derived height, which would
  switch the API to a crop.
- **`ll-rich-text` renders Angular elements, not `[innerHTML]`** (since 5.0.0), so `components` takes Angular components and hydration keeps
  the server's DOM, which `innerHTML` rebuilt. `buildRichTextTree` from `@localess/richtext` decides what to render. Measured on 300
  paragraphs with bold text and a link: 38 KB of HTML against 31 KB (2.4 against 2.1 KB gzipped), 32 ms to start against 17. The
  `llRichText` pipe still returns HTML. How it is built: [`packages/angular/CONTRIBUTING.md`](../packages/angular/CONTRIBUTING.md).
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md)), which replaced the `SKILL.md` of
  4.x.
