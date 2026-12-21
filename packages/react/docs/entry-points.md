# Entry points: which import to use

`@localess/react` has three runtime entry points and two build-time ones. Choosing the wrong one is the most common mistake.

| Import path                            | Use it for                                                                                                   | Live editing                                         | Runs in a Server Component                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------------- |
| `@localess/react`                      | A client-rendered app (Vite SPA, CRA), or a `'use client'` file outside App Router                           | Yes                                                  | Its helpers do; `LocalessDocument` and `useLocaless` are Client Components |
| `@localess/react/rsc`                  | Next.js App Router: Server Components, and `'use client'` files (it re-exports the hooks and sync functions) | Yes, through a Server Action                         | Yes                                                                        |
| `@localess/react/ssr`                  | Server rendering or Next.js `output: 'export'` when you want no live-editing code at all                     | No                                                   | Yes                                                                        |
| `@localess/react/vite`                 | `vite.config.ts` of TanStack Start, React Router v7 (framework mode) or Remix Vite                           | Through the generated `localessInit({ enableSync })` | Build time only                                                            |
| `@localess/react/vite/virtual-modules` | `compilerOptions.types` in `tsconfig.json`, so `import 'virtual:localess-init'` type-checks                  | —                                                    | Ambient types only                                                         |

`useLocaless`, the default export's `LocalessDocument` and `/rsc`'s internal listener ship `'use client'`, so a Server Component can import
from `@localess/react` or `/rsc` under either Next.js bundler, webpack included. They still run only in the browser: call `useLocaless` in a
`'use client'` file, and render the client-side `LocalessDocument` from the `'use client'` file that registers your components.

## Next.js App Router

Use `@localess/react/rsc`. Its `LocalessDocument` is a Server Component; live edits reach it through a Server Action, so no component
registration is needed in the browser. It needs a live server at request time: it works with the `default` and `standalone` outputs, not
`output: 'export'`.

For `output: 'export'`:

- Without live editing, use `@localess/react/ssr` (`LocalessServerComponent`, `LocalessServerDocument`).
- With live editing, render the default export's client-side `LocalessDocument` in a `'use client'` file, after a second, client-side
  `localessInit()` with a public token. See [prerendering.md](prerendering.md#live-editing-on-a-static-export).

## What `/ssr` leaves out

`/ssr` is the smallest bundle. It renames the renderers and drops everything that only matters for live editing:

- `LocalessServerComponent` and `LocalessServerDocument` replace `LocalessComponent` and `LocalessDocument`. They render the same way,
  without the `data-ll-*` editor attributes and without sync.
- Not exported: `LocalessComponent`, `LocalessDocument`, `useLocaless`, `useLocalessContent`, `isSyncEnabled`, `isSyncConfigured`,
  `isSyncDebug`, `getOrigin`, `localessSyncOn`, `localessSyncOnChange`, `localessSyncOnDocument`, `localessSyncReady`.
- Still exported: `localessEditable`, `localessEditableField`, `isBrowser`, `isServer`, `isIframe`, `loadLocalessSync`,
  `buildAssetQueryString`, `LocalessRichText`, `renderRichText`, `LocalessApiError` and the sync event types. They are small and inert
  outside the browser.
- Added: `localessClient`, the raw client factory, for build-time scripts (see [setup.md](setup.md#a-separate-client-for-build-scripts)).

## What `/rsc` adds to `/ssr`

`/rsc` re-exports everything from `/ssr`, including `localessClient`, plus:

- `LocalessComponent`, safe in a Server Component.
- `LocalessDocument`: a Server Component whose live sync runs through a Server Action. It is a different component from the default export's
  `LocalessDocument`, which `/rsc` does not export.
- `useLocaless` and `useLocalessContent` (in a `'use client'` file).
- `isSyncEnabled`, `localessSyncOn`, `localessSyncOnChange`, `localessSyncOnDocument`, `localessSyncReady`.

`isSyncConfigured`, `isSyncDebug` and `getOrigin` exist only on the default export.

## Common mistakes

- Rendering the default export's `LocalessDocument`, or calling `useLocaless`, in a Server Component. Both call hooks. In App Router, import
  from `/rsc`.
- Using `/ssr` and expecting live editing. It has none; use `/rsc`.
- Using the default export's `LocalessDocument` without a client-side `localessInit()`. Only the static export fallback needs this; `/rsc`'s
  `LocalessDocument` does not.

The full export list of each entry point is in [api-reference.md](api-reference.md).
