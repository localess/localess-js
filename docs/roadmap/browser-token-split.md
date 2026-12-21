# Keep tokens out of the browser bundle in React, Svelte and Angular

**Status:** Backlog (not started) · **Spans:** SDK (this repo) only, so it has no platform F-number **Recorded:** 2026-12-20, from the token
review after `@localess/nuxt` split `token` and `serverToken`.

## Problem

`@localess/nuxt` keeps every token out of the browser: `serverToken` stays on the server, `token` is optional, and `@localess/vue`'s plugin
registers components and sync without one. React and Svelte cannot do the same, so a token reaches the browser even when nothing there
fetches.

### A. React: the `localess()` Vite plugin ships its `token` to the browser

`@localess/react/vite` writes `token` into `virtual:localess-init`, which the server and the browser builds both import (the "KNOWN GAP"
comments in `src/vite/vite-plugin-localess-init.ts` and `src/vite/localess.ts`). Both playgrounds that use the plugin fetch on the server
alone: React Router in a `loader` (`playgrounds/react-router-ssr/app/routes/catch-all.tsx`), TanStack Start in a `createServerFn`
(`playgrounds/tanstack-start-ssr/src/shared/server/get-page-content.ts`). In the browser the init only registers components and starts sync,
which need no token, and React already builds asset URLs without one (`resolveAsset` in `src/core/client.ts`).

Since the token reaches the browser, `docs/vite-plugin.md` asks for a Public token, which cannot read drafts: an app on this plugin cannot
show unpublished changes in the Visual Editor.

Not affected: Next.js App Router, whose `localessInit` sits in a file only Server Components import, and the client-side `LocalessDocument`
fallback for static export, which uses a Public token on purpose.

### B. Svelte: `localessInit` needs a token in code that reaches the browser

`localessInit` runs in the root `+layout.svelte`, which runs in the browser too, and `token` is required. In `playgrounds/svelte-kit-ssr`
the layout's token is used by nothing: `+page.server.ts` fetches with its own client. Svelte also has no way to build asset URLs without a
client.

### C. Angular: needed by design

An SSR app hydrates its first page from `TransferState`, then `LocalessContentService` fetches in the browser on client-side navigation, so
the browser needs a token. The docs already ask for a Public token in `app.config.ts` and a Preview token in `app.config.server.ts`.

## Proposal

1. **React:** `localess({ serverToken, token? })`. `serverToken` goes into the server build alone, so it may be a Preview token and
   `version: 'draft'` works; `token` is an optional Public token for code that fetches in the browser. The plugin emits per-build code,
   telling them apart with `this.environment.config.consumer === 'server'` (Vite 6+). `localessInit()` accepts no token, as
   `@localess/vue`'s plugin does: it registers components, sync and asset URLs, and `getLocalessClient()` throws, naming the cause. Remove
   the "KNOWN GAP" comments and move the two playgrounds to `serverToken`.
2. **Svelte:** `token` optional in `localessInit`, as in `@localess/vue`; `getLocaless()` and `getLocalessClient()` throw, naming the cause.
   Add a tokenless asset URL builder on `@localess/client`'s `localessAssets`, like `@localess/vue`'s `useLocalessAssets()`. Drop the token
   from the playground's layout.
3. **Optional, all three:** warn when `version: 'draft'` is set in code that runs in the browser. Drafts need a Preview token, so that setup
   puts one in the bundle. The cost is a warning for preview deployments kept private on purpose.

Update each package's docs, `CHANGELOG.md`, and rule 2 of `CLAUDE.md` with what changes.
