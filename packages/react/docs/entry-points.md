# Entry points: which import to use

`@localess/react` has three runtime entry points and two build-time ones. Choosing the wrong one is the most common mistake.

| Import path                            | Use it for                                                                                         | Live editing                                           | Runs in a Server Component                               |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------- |
| `@localess/react`                      | A client-rendered app (Vite SPA, CRA), or a `'use client'` file outside App Router                 | Yes                                                    | Its helpers do; `LocalessDocument` is a Client Component |
| `@localess/react/rsc`                  | Next.js App Router: Server Components, and `'use client'` files (it re-exports the sync functions) | Yes, through a Server Action                           | Yes                                                      |
| `@localess/react/ssr`                  | Server rendering or Next.js `output: 'export'` when you want no live-editing code at all           | No                                                     | Yes                                                      |
| `@localess/react/vite`                 | `vite.config.ts` of TanStack Start, React Router v7 and v8 (framework mode) or Remix Vite          | Through the generated `defineLocaless({ enableSync })` | Build time only                                          |
| `@localess/react/vite/virtual-modules` | `compilerOptions.types` in `tsconfig.json`, so `import 'virtual:localess'` type-checks             | —                                                      | Ambient types only                                       |

The default export's `LocalessDocument` and `/rsc`'s internal listener ship `'use client'`, so a Server Component can import from
`@localess/react` or `/rsc` under either Next.js bundler, webpack included. Render the client-side `LocalessDocument` from the
`'use client'` file that registers your components.

All three runtime entry points export `defineLocaless` and `localessClient`; [setup.md](setup.md) says what each is for. Which one each file
of an app imports from is in your framework's page: [nextjs.md](nextjs.md), [react-router.md](react-router.md),
[tanstack-start.md](tanstack-start.md), [vite.md](vite.md).

## Next.js App Router

Use `@localess/react/rsc`. Its `LocalessDocument` is a Server Component; live edits reach it through a Server Action, so no component
registration is needed in the browser. It needs a live server at request time: it works with the `default` and `standalone` outputs, not
`output: 'export'`.

For `output: 'export'`, **import nothing from `/rsc`**, in any file. Its `LocalessDocument` stops the build with "Server Actions are not
supported with static export", and with webpack (`next build --webpack`) so does any other value from it, even a helper in a schema
component. Instead:

- Without live editing, use `@localess/react/ssr` (`LocalessServerComponent`, `LocalessServerDocument`).
- With live editing, render the default export's client-side `LocalessDocument` in a `'use client'` file that calls `defineLocaless()`
  itself. See [nextjs.md](nextjs.md#live-editing-on-a-static-export).
- Schema components import from `@localess/react` in both cases.

## What `/ssr` leaves out

`/ssr` is the smallest bundle. It renames the renderers and drops everything that only matters for live editing:

- `LocalessServerComponent` and `LocalessServerDocument` replace `LocalessComponent` and `LocalessDocument`. They render the same way,
  without sync, and without `data-ll-*` attributes of their own. The ones your components spread stay.
- Not exported: `LocalessComponent`, `LocalessDocument`, `isSyncEnabled`, `isSyncConfigured`, `isSyncDebug`, `getOrigin`, `localessSyncOn`,
  `localessSyncOnChange`, `localessSyncOnDocument`, `localessSyncReady`.
- Still exported: `localessEditable`, `localessEditableField`, `isBrowser`, `isServer`, `isIframe`, `loadLocalessSync`,
  `buildAssetQueryString`, `LocalessRichText`, `renderRichText`, `LocalessApiError` and the sync event types. They are small and inert
  outside the browser.

## What `/rsc` adds to `/ssr`

`/rsc` re-exports everything from `/ssr`, plus:

- `LocalessComponent`, safe in a Server Component.
- `LocalessDocument`: a Server Component whose live sync runs through a Server Action. It is a different component from the default export's
  `LocalessDocument`, which `/rsc` does not export.
- `isSyncEnabled`, `localessSyncOn`, `localessSyncOnChange`, `localessSyncOnDocument`, `localessSyncReady`.

`isSyncConfigured`, `isSyncDebug` and `getOrigin` exist only on the default export.

## Common mistakes

- Rendering the default export's `LocalessDocument` in a Server Component without registering components in the browser. In App Router,
  import it from `/rsc`.
- Using `/ssr` and expecting live editing. It has none; use `/rsc`.
- Using the default export's `LocalessDocument` in Next.js without a client-side `defineLocaless()`, so no component is found. A static
  export needs that call; `/rsc`'s `LocalessDocument` does not.

The full export list of each entry point is in [api-reference.md](api-reference.md).
