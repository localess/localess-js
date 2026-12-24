# @localess/client — contributor notes

Core JavaScript/TypeScript SDK for the Localess headless CMS: the client factory, caching, errors, and asset URLs. Built with Vite in
library mode, one entry, ESM-only ([ADR 015](decisions/015-esm-only-packages.md)).

**For servers and builds, with one exception:** a browser-only app (SPA) fetches in the browser, with a Public token (published content and
translations only). With React, Vue, Svelte or Angular it takes the client from that framework's package; it imports `@localess/client`
itself only when its framework has no Localess package. An app that is rendered on a server or prerendered has no token in the browser. The
token's prefix names its type: `pub_` may go to a browser-only app, `prv_` stays on a server, `mgt_` is never for this package.
`localessClient()` throws for an `mgt_` token, and for a `prv_` one in a browser. → [ADR 001](decisions/001-server-side-only.md)

**The user-facing reference is not here.** It ships inside the npm package and lives in [`packages/client/docs/`](../packages/client/docs),
indexed by [`packages/client/AGENTS.md`](../packages/client/AGENTS.md) (ADR 014). Change the API docs there, not in this file, so there is
one copy:

| Topic                                                                                | File                                                           |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Install, tokens, every `localessClient` option, a preview deployment, typing content | [`setup.md`](../packages/client/docs/setup.md)                 |
| The fetching methods, the `resolve*` flags, `findLink`, `findReference`              | [`fetching.md`](../packages/client/docs/fetching.md)           |
| Asset URLs, transform parameters, `fit`                                              | [`assets.md`](../packages/client/docs/assets.md)               |
| The client's cache, a custom `ICache`, `fetchInit`, cache tags                       | [`caching.md`](../packages/client/docs/caching.md)             |
| `LocalessApiError`, `LocalessNetworkError`, retries, timeouts, cancellation          | [`errors.md`](../packages/client/docs/errors.md)               |
| `syncScriptUrl`, the deprecated Visual Editor re-exports                             | [`visual-editor.md`](../packages/client/docs/visual-editor.md) |
| Every export, the content types                                                      | [`api-reference.md`](../packages/client/docs/api-reference.md) |

`node scripts/verify-agent-docs.mjs client` (after `npm run build:client`) fails when a link or anchor breaks, a doc file is missing from
the index, the inlined part of `AGENTS.md` goes over 4096 bytes, or an export is not mentioned anywhere in the docs.

## Source layout

The module map, and the step-by-step for adding an API method, are in
[`packages/client/CONTRIBUTING.md`](../packages/client/CONTRIBUTING.md).

## Design decisions

- **Zero external dependencies.** `dependencies` holds `@localess/model` (the data types, re-exported unchanged with `export type *`) and
  `@localess/live-preview` (deprecated re-exports only), nothing else. → [ADR 002](decisions/002-zero-production-deps.md),
  [ADR 009](decisions/009-shared-model-package.md)
- **The cache is in memory, per instance, TTL-based and capped** at `DEFAULT_CACHE_MAX_ENTRIES`. Its key drops the token, so one cache
  shared by a Public and a Preview client leaks drafts: the docs warn against it. → [ADR 003](decisions/003-ttl-cache-design.md)
- **A request carrying `fetchInit` bypasses the client cache**, so a framework's revalidation is never shadowed by a second cache. Generated
  cache tags are a public contract: webhook handlers rebuild them with `localessCacheTags`.
- **Retries, timeouts and cancellation are on by default**, with full-jitter backoff, `Retry-After` honoured up to `maxDelayMs`, and a
  caller's abort never retried. → [ADR 010](decisions/010-client-resilience.md)
- **Errors carry a `hint`** computed from the status and the API's body (`message`, `code`, `details`), and are printed as a boxed summary
  with the token redacted; a missing document (Localess's own `404` of a content request) as one `console.warn` line. No ANSI colour under
  `NO_COLOR` or `NEXT_RUNTIME`: Next.js mirrors server output into the browser overlay verbatim.
- **Asset transform parameters are validated client-side** (`w`, `h`, `q` whole numbers in range), because the API's `400` is cached by the
  CDN for an hour. The SDK sends no default `fit`, so URLs stay byte-identical to the API's defaults.
- **No component naming.** The framework packages match a file to a schema by `schemaTypeName` from `@localess/model`
  ([ADR 016](decisions/016-component-folders.md)); the strategies of ADR 012 were removed in 5.0.0.
- **Visual Editor helpers moved to `@localess/live-preview`.** The re-exports here are deprecated, each name with its own `@deprecated` tag,
  and go in a future major. → [ADR 013](decisions/013-live-preview-package.md)
- **Agent docs** ship as `AGENTS.md` plus `docs/` ([ADR 014](decisions/014-agent-docs-in-packages.md)), which replaced the `SKILL.md` of
  4.x.

## Common mistakes

- **Adding a production dependency.** Never add anything beyond `@localess/model` and `@localess/live-preview` to `dependencies` in
  `packages/client/package.json`.
- **Logging the token.** Every URL that reaches a `console` method or an error goes through `redactToken()`.
- **A new place that creates a client or ships a token to the browser without the token check.** Go through `localessClient()`, or call
  `localessTokenProblem(token, options)` and throw what it returns, as `@localess/nuxt` and `@localess/angular`'s `provideLocalessClient()`
  do when they are configured. `defineLocaless()`, `@localess/react`'s Vite plugin, `@localess/astro`'s `localess()` and
  `@localess/angular`'s `provideLocaless()` take no token. It refuses a token that cannot work (a Management token, one without a prefix, or
  a Public one with `version: 'draft'`), and a Preview token in a browser, unless `dangerouslyAllowPreviewTokenInBrowser` is set
  ([ADR 001](decisions/001-server-side-only.md)).
- **Printing a framework's configuration in its own words.** Every framework package goes through `logLocalessConfig()`
  (`src/config-message.ts`), so the rows, their order and wording stay the same: with `token` it prints the client's rows, with `components`
  the rows about rendering. It prints a token's type only, once per process or page load, and outside development only with `debug` or a
  build tool's logger. It skips Next.js's worker processes (`IS_NEXT_WORKER`).
- **Changing the public surface without the upstream check** (CLAUDE.md rule 5): the framework packages and `@localess/cli` consume it
  through their `models` / `utils` / client files.
