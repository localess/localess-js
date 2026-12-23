# Split the setup from the client

**Status:** In progress: React and Svelte are done, Vue is next · **Spans:** SDK (this repo) only, so it has no platform F-number
**Recorded:** 2026-12-20, from the token review; replanned 2026-12-23. Replaces the earlier plan, an optional `token` in `localessInit()`
and a `serverToken` in React's Vite plugin.

## Problem

`localessInit()`, now `defineLocaless()`, did two jobs in React and Svelte: it registers the components and live edits, and it creates the
client that fetches. The browser needs the first job in every app that hydrates. It needs the second only where the browser fetches. As one
call does both, it asks for a token everywhere:

| Setup                                                            | Why the token is in the browser                                  | What needs it there                                |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------- |
| React Router, TanStack Start (`localess()` plugin), until step 1 | The plugin wrote one `localessInit()` for the server and browser | Nothing                                            |
| Next.js static export (client `LocalessDocument`), until step 1  | The browser's own `localessInit()` required `token`              | Nothing                                            |
| SvelteKit with server rendering or prerendering, until step 2    | `defineLocaless()` ran in the root layout and required `token`   | Nothing: asset URLs need the client, not its token |
| React SPA, Vue SPA, SvelteKit SPA, Angular, Analog               | The browser fetches pages itself                                 | Fetching                                           |

## Decided (2026-12-23)

- **`defineLocaless()` sets up rendering**, `localessInit()` until its rename the same day: `origin`, `spaceId`, components, fallback, live
  edits. It never takes a token or a client, and returns nothing.
- **`localessClient()` fetches:** it always takes a token. The app creates it where it fetches: in a server file, or in a browser-only app
  in the browser.
- **A browser-only app does the same:** its `defineLocaless()` does not take the client either.
- **Public and Preview tokens are both accepted**; the check comes later ([token-type-guard.md](token-type-guard.md)).

```ts
// a server file: fetches
export const client = localessClient({ origin, spaceId, token });

// shared with the browser: renders
defineLocaless({ origin, spaceId, components, enableSync });
```

**No fetching hook in React.** `useLocalessContent` and `useLocaless` took the client from `localessInit()`. They are removed rather than
given a client: a router's loader, TanStack Query or SWR does the job, as Storyblok's React SDK also leaves it to them.

## Steps

1. **Done:** React, with its seven playgrounds. The `localess()` Vite plugin has no `token`, so React Router and TanStack Start can fetch
   drafts on the server ([playground-drafts.md](playground-drafts.md)).
2. **Done:** Svelte, with its three playgrounds. `getLocaless()` is gone, and components build asset URLs with `resolveAsset(asset)`, as in
   React.
3. Proposed: Vue. The plugin already works without a token; its `token` option would go away. Decided: the same names in every framework, so
   `resolveAsset` there too.
4. Nuxt and Astro keep their config file, which creates the client on the server. Angular is reviewed separately.

**The check that it holds:** `npm run test:playgrounds` fails for any token in a file a browser loads, except in the playgrounds marked
`publicTokenInBrowser` (Angular and Analog) and the browser-only apps.
