# Split the setup from the client

**Status:** Next, one question open · **Spans:** SDK (this repo) only, so it has no platform F-number **Recorded:** 2026-12-20, from the
token review; replanned 2026-12-23. Replaces the earlier plan, an optional `token` in `localessInit()` and a `serverToken` in React's Vite
plugin.

## Problem

`localessInit()` in React and Svelte does two jobs: it registers the components and live edits, and it creates the client that fetches. The
browser needs the first job in every app that hydrates. It needs the second only where the browser fetches. As one call does both, it asks
for a token everywhere:

| Setup                                              | Why the token is in the browser                                   | What needs it there                                |
| -------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------- |
| React Router, TanStack Start (`localess()` plugin) | The plugin writes one `localessInit()` for the server and browser | Nothing                                            |
| Next.js static export (client `LocalessDocument`)  | The browser's own `localessInit()` requires `token`               | Nothing                                            |
| SvelteKit with server rendering or prerendering    | `localessInit()` runs in the root layout and requires `token`     | Nothing: asset URLs need the client, not its token |
| React SPA, Vue SPA, SvelteKit SPA, Angular, Analog | The browser fetches pages itself                                  | Fetching                                           |

## Decided (2026-12-23)

- **`localessInit()` sets up rendering:** `origin`, `spaceId`, components, fallback, live edits. It never takes a token or a client, and
  returns nothing.
- **`localessClient()` fetches:** it always takes a token. The app creates it where it fetches: in a server file, or in a browser-only app
  in the browser.
- **A browser-only app does the same:** its `localessInit()` does not take the client either.
- **Public and Preview tokens are both accepted**; the check comes later ([token-type-guard.md](token-type-guard.md)).

```ts
// a server file: fetches
export const client = localessClient({ origin, spaceId, token });

// shared with the browser: renders
localessInit({ origin, spaceId, components, enableSync });
```

## Open

**How the browser hooks get the client.** `useLocalessContent` and `useLocaless` (React) and `getLocaless()` (Svelte) take it from
`localessInit()` today. One option: the app passes it, `useLocalessContent(client, slug, options)`.

## Proposed steps

1. React, with the Next.js, React SPA, React Router and TanStack Start playgrounds. The `localess()` Vite plugin would lose `token`, so
   React Router and TanStack Start can fetch drafts on the server ([playground-drafts.md](playground-drafts.md)).
2. Svelte: schema components build asset URLs without a token, as `useLocalessAssets()` does in Vue.
3. Vue: the plugin already works without a token; its `token` option would go away.
4. Nuxt and Astro keep their config file, which creates the client on the server. Angular is reviewed separately.

**The check that it holds:** `npm run test:playgrounds` fails for any token in a file a browser loads, in every playground whose browser
does not fetch.
