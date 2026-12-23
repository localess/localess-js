# Contributing to @localess/client

Core SDK. Server-side only (ADR 001 — a Preview or Management token never reaches the browser; client-side use of a Public token is
implemented in the framework packages, never by importing this package in the browser). Zero external dependencies (depends only on the
in-monorepo `@localess/model` package for data-model types, and on `@localess/live-preview` solely for deprecated Visual Editor re-exports —
ADR 013). Node.js >= 24.0.0.

## Module map

| File                | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/client.ts`     | `localessClient` factory, `LocalessClient` interface, option/param types, `LocalessApiError` / `LocalessNetworkError`, hint computation, boxed console error output                                                                                                                                                                                                                                                                                                                              |
| `src/cache.ts`      | `ICache`, `Cache`, `NoCache`, `TTLCache`                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `src/cache-tags.ts` | `localessCacheTags`, `LOCALESS_CACHE_TAG`, `LocalessCacheTarget` (framework cache-tag convention)                                                                                                                                                                                                                                                                                                                                                                                                |
| `src/utils/`        | `buildAssetQueryString`; re-exports `findLink`, `findReference`, `findAsset` from `@localess/model`, where they are defined                                                                                                                                                                                                                                                                                                                                                                      |
| `src/index.ts`      | barrel, `export type * from '@localess/model'` (every model type, unchanged), plus **deprecated** re-exports from `@localess/live-preview` (`loadLocalessSync`, `localessEditable`, `localessEditableField`, `isBrowser` / `isServer` / `isIframe`, and the types `LocalessSync`, `EventToApp`, `EventToAppOf`, `EventToAppType`, `EventCallback`) — ADR 013. Each name carries its own `@deprecated` tag (TypeScript ignores one above the whole `export` statement); `index.test.ts` checks it |

Tests are sibling `*.test.ts` files (vitest); `client.ts` is split across `client.test.ts`, `client.cache.test.ts` and
`client.resilience.test.ts`. Build `@localess/model` first (`npm run build:model`) before running this package's tests.

## Adding a New API Method

**1. Add the method signature to the `LocalessClient` interface in `src/client.ts`:**

```typescript
// Example: fetching a list of assets
getAssets(params?: AssetsFetchParams): Promise<Assets>;
```

**2. Define the fetch params type in `src/client.ts` (above the interface):**

```typescript
export type AssetsFetchParams = {
  /**
   * Filter by folder path.
   * @example 'images/heroes'
   */
  folder?: string;
  /**
   * Cancels the request. See `ContentFetchParams.signal`.
   */
  signal?: AbortSignal;
};
```

**3. Implement the method in the `localessClient` factory return object in `src/client.ts`:**

Follow the exact same pattern as existing methods — build the URL, then delegate to the shared
`fetchJson<T>(url, methodLabel, signal?, fetchInit?)` helper (defined once per client instance, above the returned object), which handles
the cache check, timeout/retry, the fetch, non-2xx/network error handling (as `LocalessApiError`/`LocalessNetworkError`), and storing the
result in cache. Pass every caller-supplied value through `encode()` (a slug path through `encodeSlugPath()`), and log URLs only through
`redactToken()`:

```typescript
async getAssets(params?: AssetsFetchParams): Promise<Assets> {
  if (options.debug) {
    console.log(LOG_GROUP, 'getAssets() params : ', JSON.stringify(params));
  }
  const folder = params?.folder ? `&folder=${encode(params.folder)}` : '';
  const url = `${normalizedOrigin}/api/cdn/v1/spaces/${options.spaceId}/assets?token=${options.token}${folder}`;
  if (options.debug) {
    console.log(LOG_GROUP, 'getAssets fetch url : ', redactToken(url));
  }
  return fetchJson<Assets>(url, 'getAssets', params?.signal);
},
```

**4. If returning a new type, add it to `@localess/model` instead of this package:**

Data-model types (anything shaping an API response) live in `packages/model/src/`, not here — see `packages/model/CONTRIBUTING.md` for how
to add one. Files here import it straight from `@localess/model`, and `src/index.ts` re-exports every model type with
`export type * from '@localess/model';`, so whatever you add there is exported automatically. Declare a type in this package only when it is
genuinely client-specific and not a shared domain shape, next to the code that uses it (rare — check with the maintainer before doing this).

**5. Export the new fetch params type from `src/index.ts` if it's part of the public API.**

`src/index.ts` re-exports everything via `export * from './client'` — new types in `client.ts` are automatically public. Models go through
`src/models/index.ts` → `src/index.ts`.

**6. Add tests** in `src/client.test.ts` — at minimum the URL the method builds (including a value with `&`, `#` or `/`, which must arrive
encoded), cache behaviour, and that non-2xx / network failures reject with `LocalessApiError` / `LocalessNetworkError`.

**7. Update the docs** — the topic file in `packages/client/docs/` (ships in the npm package; usually `fetching.md`) with the new method
signature and a usage example, `docs/api-reference.md` with the export, `packages/client/AGENTS.md` if it changes a rule or the doc index,
and `packages/client/README.md`. Then `npm run build:client && node scripts/verify-agent-docs.mjs client`, which fails while an export is
missing from the docs (ADR 014).

**8. Upstream check.** When adding, removing, or renaming anything on the public surface, check whether `@localess/react`,
`@localess/angular`, `@localess/vue`, `@localess/svelte`, `@localess/astro`, or `@localess/cli` consume it (each imports the client only
through its `models` / `utils` / client files — see their `CONTRIBUTING.md`) and update them.

## Hard Constraints

- **No React imports.** No `react` in any import.
- **No CLI logic.** No `commander`, `inquirer`, or filesystem imports.
- **No `dependencies` beyond `@localess/model` and `@localess/live-preview`.** Never add anything else to `dependencies` in `package.json`.
  Use `devDependencies` for build tools only.
- **Server-side only.** Never use `window`, `document`, or browser globals (ADR 001). Browser-only Visual Editor code lives in
  `@localess/live-preview`, not here (ADR 013). The code still runs in browsers, though: framework packages bundle it for Public tokens. So
  check for a Node global first (`typeof process !== 'undefined'`), and never let logging stand between a request and the error it throws.
- **Never log the token**, `debug` output included. Every URL that reaches any `console` method or an error object goes through
  `redactToken()` first, and the options are logged with `token: '***'`.

## Build

```bash
npm run build:client
# or from packages/client/
npm run build
```

The build runs `npm run typecheck` (`tsc --noEmit`, tests included) first: vitest strips types, so a type error in a test would otherwise
pass unnoticed.

Output: `dist/index.js` (ES module only, [ADR 015](../../docs/decisions/015-esm-only-packages.md)) and `dist/index.d.ts` (types). Relative
imports carry a `.js` extension, which the `NodeNext` tsconfig enforces. The client sends its version as the `X-Localess-Agent-Version`
request header: `__LOCALESS_VERSION__`, which `define` replaces with the `package.json` version, in both `vite.config.mts` and
`vitest.config.mts` (declared in `src/version.d.ts`). Importing `package.json` instead would put the whole manifest in the bundle.
