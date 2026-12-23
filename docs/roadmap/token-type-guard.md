# Refuse a Preview token in the browser

**Status:** Later (not scheduled) · **Spans:** SDK (this repo) only, so it has no platform F-number **Recorded:** 2026-12-21, while planning
[playground-drafts.md](playground-drafts.md). Built on 2026-12-21, taken out again on 2026-12-23 before any release.

## Problem

Every Localess 5 token names its type in its prefix (the platform's `docs/auth-tokens.md`):

| Prefix | Type       | What the platform allows                                                   |
| ------ | ---------- | -------------------------------------------------------------------------- |
| `pub_` | Public     | CDN API: published content, links and translations. Safe in browser code   |
| `prv_` | Preview    | CDN API: published content and drafts (`version=draft`). Not a public site |
| `mgt_` | Management | Management API only (`Authorization: Bearer`). Secret: servers and CI only |

A Preview token in browser code reaches every visitor, who can then read every draft of the space. The SDK accepts it and only logs a
warning in that browser's console, which a developer can miss.

## Today

| Token     | On a server | In a browser   | With `version: 'draft'` |
| --------- | ----------- | -------------- | ----------------------- |
| `pub_`    | accepted    | accepted       | throws                  |
| `prv_`    | accepted    | logs a warning | accepted                |
| `mgt_`    | throws      | throws         | throws                  |
| No prefix | throws      | throws         | throws                  |

What throws can never work, so `localessTokenProblem()` refuses it when a client is created or a package is configured. What is missing is
the one case that works and leaks: `prv_` in a browser.

## Why it was taken out

The first version threw for `prv_` in a browser. In several setups one `defineLocaless()` served the server and the browser (React Router,
TanStack Start, SvelteKit), so a token that was right on the server failed because of the browser, for an app that never fetches there. The
error was correct and hard to act on. Decided on 2026-12-23: accept both types in a browser, simplify the setup first, add the check back
after. The error for `pub_` with `version: 'draft'` stayed: it can never work, wherever it runs.

## Before adding it back

1. **Split the setup from the client** ([browser-token-split.md](browser-token-split.md)): done in React and Svelte, next in Vue. A token is
   then only where something fetches, so an error about it points at the line that is wrong.
2. **Decide how loud it is**: an error, or an error in production builds and a warning in development.
3. **Decide the way past it** for a preview site that is not public, such as one behind a login. The first version had
   `dangerouslyAllowPreviewTokenInBrowser: true`.

## What to check then

- `localessClient()`: `prv_` in a browser (`typeof window`).
- At build time, where a package knows the token ships to the browser: `@localess/nuxt`'s `token` (also at run time, for
  `NUXT_PUBLIC_LOCALESS_TOKEN`).

The first version, with its tests, is in the git history before 2026-12-23: `packages/client/src/token.ts`.
