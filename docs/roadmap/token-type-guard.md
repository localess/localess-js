# Refuse a Preview token in the browser

**Status:** Done 2026-12-23, unreleased · **Spans:** SDK (this repo) only, so it has no platform F-number **Recorded:** 2026-12-21, while
planning [playground-drafts.md](playground-drafts.md). Built on 2026-12-21, taken out on 2026-12-23 and added back the same day, after the
setup and the client were split.

## Problem

Every Localess 5 token names its type in its prefix (the platform's `docs/auth-tokens.md`):

| Prefix | Type       | What the platform allows                                                   |
| ------ | ---------- | -------------------------------------------------------------------------- |
| `pub_` | Public     | CDN API: published content, links and translations. Safe in browser code   |
| `prv_` | Preview    | CDN API: published content and drafts (`version=draft`). Not a public site |
| `mgt_` | Management | Management API only (`Authorization: Bearer`). Secret: servers and CI only |

A Preview token in browser code reaches every visitor, who can then read every draft of the space. Every new space starts with one token, a
Preview one, so it is the first a developer copies.

## Now

| Token     | On a server | In a browser                                               | With `version: 'draft'` |
| --------- | ----------- | ---------------------------------------------------------- | ----------------------- |
| `pub_`    | accepted    | accepted                                                   | throws                  |
| `prv_`    | accepted    | throws; `dangerouslyAllowPreviewTokenInBrowser`: a warning | accepted                |
| `mgt_`    | throws      | throws                                                     | throws                  |
| No prefix | throws      | throws                                                     | throws                  |

`localessTokenProblem()` in `packages/client/src/token.ts` is the one check. `localessClient()` throws what it returns, and so do
`@localess/angular`'s `provideLocalessClient()` and `@localess/nuxt` when they are configured.

## Why the first version was taken out

It threw for `prv_` in a browser too. In several setups one `defineLocaless()` served the server and the browser (React Router, TanStack
Start, SvelteKit), so a token that was right on the server failed because of the browser, for an app that never fetches there. The setup and
the client are two calls now ([browser-token-split.md](browser-token-split.md)), so the error points at the line that is wrong.

## Options compared

| Option                                           | Decision                                                                                                      |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Keep the warning only                            | No: easy to miss, and drafts leak                                                                             |
| **Always an error, with an opt-out**             | **Chosen:** seen on the first run, the same in every framework                                                |
| A warning in development, an error in production | No: found out after deploying, and a library in a browser cannot tell reliably whether it runs in development |

The reasons are in [ADR 001](../decisions/001-server-side-only.md), the last amendment.

## Tested by

- Unit tests of the check, the client and `provideLocalessClient()`.
- `e2e/browser/pages.spec.mts`: each browser-only playground, given a Preview token in place of its Public one, shows the error and reads
  nothing from Localess.
