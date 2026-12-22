# Keep tokens out of the browser when nothing there fetches

**Status:** In progress · **Spans:** SDK (this repo) only, so it has no platform F-number **Recorded:** 2026-12-20, from the token review
after `@localess/nuxt` split `token` and `serverToken`; replanned 2026-12-22, after the [token check](token-type-guard.md) and the
[live edits](F28-live-edit-resolved-maps.md).

## Problem

Most sites fetch on the server, and their browser code only registers components and applies live edits. Neither needs a token, and since
F28 an edit brings its links, references and assets with it. `@localess/vue` and `@localess/nuxt` already work without a token in the
browser. React and Svelte ask for one all the same:

| Setup                                              | Why the token is in the browser                                   | What needs it there                                |
| -------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------- |
| React Router, TanStack Start (`localess()` plugin) | The plugin writes one `localessInit()` for the server and browser | Nothing                                            |
| Next.js static export (client `LocalessDocument`)  | The browser's own `localessInit()` requires `token`               | Nothing                                            |
| SvelteKit with server rendering or prerendering    | `localessInit()` runs in the root layout and requires `token`     | Nothing: asset URLs need the client, not its token |
| React SPA, Vue SPA, SvelteKit SPA, Angular, Analog | The browser fetches pages itself                                  | Fetching                                           |

Two costs:

1. **React Router and TanStack Start cannot fetch drafts.** The plugin's token reaches the browser, so it must be a Public token, on the
   server too, and a Public token reads published content only. A document that was never published answers `404`, so an author cannot
   preview a new page at all. A published one shows its draft only inside the Visual Editor, which sends it once connected; a preview link
   opened outside the editor shows the published version. The way round it, `dangerouslyAllowPreviewTokenInBrowser`, is not for a public
   site. It also blocks these two in [playground-drafts.md](playground-drafts.md).
2. **A token is in the bundle for no reason.** A Public token there is safe, but it has to be created, passed to the browser build and
   replaced in it, and a reader has to work out that it may be there.

## Proposal

### 1. React: `localessInit()` without a token

`token` becomes optional, as in `@localess/vue`. Without it, `localessInit()` registers the components, sync and asset URLs, creates no
client and returns `undefined`. `getLocalessClient()`, `useLocalessContent` and `useLocaless` then throw, naming the cause:
"`localessInit()` ran without a `token`: fetch on the server, or give it a Public token". `resolveAsset` works as before: it never used the
token.

The static export's browser file loses its token:

```tsx
// page-client.tsx
'use client';
localessInit({ origin, spaceId, enableSync: true, components }); // was: token: 'pub_…' too
```

The return type follows the option: a `string` token gives a `LocalessClient`, none gives `undefined`.

### 2. React: `serverToken` in the `localess()` Vite plugin

The same two options as `@localess/nuxt`:

```ts
// vite.config.ts
localess({
  origin: env.LOCALESS_ORIGIN,
  spaceId: env.LOCALESS_SPACE_ID,
  serverToken: env.LOCALESS_API_TOKEN, // the server build only: a Preview token is fine
  version: preview ? 'draft' : undefined, // now possible
  // token: env.LOCALESS_PUBLIC_TOKEN, // only if the browser fetches: useLocalessContent, useLocaless
});
```

| Set                | The server's client uses | The browser's client uses |
| ------------------ | ------------------------ | ------------------------- |
| `serverToken` only | `serverToken`            | none: no client           |
| both               | `serverToken`            | `token`                   |
| `token` only       | `token`, as today        | `token`, as today         |
| neither            | none; the build warns    | none                      |

- The plugin writes different code for each build: Vite tells it which one it is loading the module for. Checked on 2026-12-22 with a probe
  in both `-ssr` playgrounds: each build loads `virtual:localess-init` once for the browser and once for the server, and says which. The
  flag (`options.ssr`) exists in every Vite version the package supports (5 to 8).
- The code for the browser never contains `serverToken`, nor the name of the option.
- `serverToken` is checked as a server token (`pub_` or `prv_`; `version: 'draft'` needs `prv_`) and `token` as a browser one, when the
  build starts, as in Nuxt.
- `version` and `cacheTTL` go to the server's client. The browser's client gets `version` only with a Preview token, that is with
  `dangerouslyAllowPreviewTokenInBrowser`; a Public token cannot read drafts.

`serverToken` is in the server's build output, as the token is today and as Astro's is: that folder must not be public. An app that must
read it when the server starts creates its own client in a server file instead.

### 3. Svelte: `localessInit()` without a token

`token` becomes optional, and `getLocaless()` throws, naming the cause. Schema components use `getLocaless()` today to build asset URLs, so
a new `getLocalessAssets()` gives them `assetLink`, `assetOriginalLink` and `assetDownloadLink` without a token, as `useLocalessAssets()`
does in Vue. `LocalessRichText` uses it for the images that show an asset.

```svelte
<script lang="ts">
  import { getLocalessAssets } from '@localess/svelte';

  const { assetLink } = getLocalessAssets(); // was: getLocaless(), which needs a token
</script>
```

### What stays

- **Angular and Analog** need a Public token in the browser: after the first page, a link in the app fetches the next one there. The docs
  already give the server its own Preview token in `app.config.server.ts`.
- **Browser-only apps** need a Public token: everything is fetched there.
- **Astro and Next.js App Router** (`/rsc`) already keep the token on the server.

Nothing breaks: every setup of today keeps working as it is. Only TypeScript code that types the result of `localessInit()` with an optional
token sees `undefined` as a possible value.

## Steps

| #   | Step                                                                                                                 | State |
| --- | -------------------------------------------------------------------------------------------------------------------- | ----- |
| 1   | React: `token` optional in `localessInit()`; `next-ssg`'s browser file without a token                               | Next  |
| 2   | React: `serverToken` in the Vite plugin; the four React Router and TanStack Start playgrounds use it                 |       |
| 3   | Svelte: `token` optional, `getLocalessAssets()`; `svelte-kit-ssr` and `svelte-kit-ssg` without a token in the layout |       |

Each step has unit tests, the package's docs and `AGENTS.md`, and the changelog. Together they update rule 2 of `CLAUDE.md` and
[ADR 001](../decisions/001-server-side-only.md).

**The check that it holds:** `npm run test:playgrounds` fails today when a file a browser loads contains a Preview token. For the seven
playgrounds above, and Nuxt's two, it will fail for any token, the Public one included.

## Decided

- **The name is `serverToken`**, as in `@localess/nuxt`.
- **The Vite plugin warns when no token is set**, as Nuxt does, rather than failing the build: an app may create its own client on the
  server.

## Decided against

- **A warning for `version: 'draft'` in browser code**, part of the first plan: since the token check, a Public token with it throws and a
  Preview token in the browser throws or warns.
- **Reusing `token` and leaving it out of the browser build**: one name would then mean "public" in Nuxt and "secret" in the plugin, and an
  app whose browser does fetch would stop working without an error in the build.

## Afterwards

React Router and TanStack Start can join the other SSR playgrounds in [playground-drafts.md](playground-drafts.md).
