# Split the setup from the client

**Status:** Done · **Spans:** SDK (this repo) only, so it has no platform F-number **Recorded:** 2026-12-20, from the token review;
replanned 2026-12-23. Replaces the earlier plan, an optional `token` in `localessInit()` and a `serverToken` in React's Vite plugin.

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
- **Public and Preview tokens are both accepted**; the check came after the split ([token-type-guard.md](token-type-guard.md)).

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
3. **Done:** Vue, with `vue-spa`. The same names as in React, `resolveAsset` too: `defineLocaless()` replaces the `Localess` plugin, and
   `useLocaless()` and `useLocalessAssets()` are gone.
4. **Done:** Nuxt keeps its config file, whose one token, `token`, stays on the server. The public `token` option is gone: an app that
   fetches in the browser creates its own client.
5. **Done:** Astro. Its `localess()` in the config file takes no token, and the app creates its client in a server file. The plan was to
   keep both in the config file, but Astro has no run-time configuration as Nuxt does: the token was written into the server bundle, and the
   client was missing in an endpoint until a page had been rendered.
6. **Done:** Angular. `provideLocaless()` takes no token, and the new `provideLocalessClient()` takes it, with `origin` and `spaceId` from
   the first. Most Angular apps still needed a Public token in the browser, where resolvers run on client-side navigation, until step 7.
7. **Done:** Angular without a token in the browser. With server rendering or prerendering, the browser reads the next page's content from
   that page's HTML, so `provideLocalessClient()` goes in `app.config.server.ts` only.

**The check that it holds:** `npm run test:playgrounds` fails for any token in a file a browser loads, but for a Public one in the
browser-only apps.
