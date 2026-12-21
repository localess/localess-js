# Refuse a token used where its type does not belong

**Status:** Done 2026-12-21 — client, Nuxt and React Vite build checks, e2e mock, docs · **Spans:** SDK (this repo) only, so it has no
platform F-number **Recorded:** 2026-12-21, while planning [playground-drafts.md](playground-drafts.md).

## Problem

Since Localess 5.0, every API token names its type in its prefix (the platform's `docs/auth-tokens.md` and
`apps/server/src/shared/utils/api-token-format.ts`): `<prefix>_<32 random base62><6-character checksum>`, matching
`^(pub|prv|mgt)_[A-Za-z0-9]{38}$`. Tokens from before 5.0 were not migrated, so every working token has one.

| Prefix | Type       | What the platform allows                                                   |
| ------ | ---------- | -------------------------------------------------------------------------- |
| `pub_` | Public     | CDN API: published content, links and translations. Safe in browser code   |
| `prv_` | Preview    | CDN API: published content and drafts (`version=draft`). Not a public site |
| `mgt_` | Management | Management API only (`Authorization: Bearer`). Secret: servers and CI only |

`@localess/cli` already refuses anything but `mgt_` (`packages/cli/src/session.ts`). The website SDKs check nothing: a Preview token in
browser code reaches every visitor, who can then read drafts; a Management token is put in CDN URLs, which the CDN refuses, after the URL
has been logged; and `version: 'draft'` with a Public token fails on the first request with a `403`.

## Rule

| Where the client runs                                          | `pub_` | `prv_` | `mgt_` | No prefix |
| -------------------------------------------------------------- | ------ | ------ | ------ | --------- |
| Server: SSR, build scripts, prerendering                       | yes    | yes    | no     | no        |
| Browser: SPA, a hydrated page, the `LocalessDocument` fallback | yes    | no     | no     | no        |

And `version: 'draft'` needs `prv_`.

Decisions (2026-12-21):

- **A token with no prefix is refused**, as the CLI refuses one: Localess 5 issues no such token, and SDK 5 does not support a Localess 4
  server, whose tokens have none.
- **Only the prefix is checked**, not the checksum. The server rejects a bad checksum before any lookup, and a copy of its CRC32 in the
  client is one more thing to keep in step with the platform.
- **A rule break throws**, with a message that names the fix, so it cannot go unnoticed.
- **It ships in 5.0.0**: breaking for a token with no prefix and for a Preview token in the browser.
- **A Preview token in the browser can be allowed on purpose** (decided 2026-12-21, after the four steps): the error stays the default, and
  `dangerouslyAllowPreviewTokenInBrowser: true` turns it into a warning, for a deployment that is not public. Only that case: the others
  cannot work against the API.

The SDK cannot tell a public deployment's server from a preview deployment's, so a `prv_` token on the server is allowed, as the platform
allows it: keeping it off a public site is a deployment choice, which the packages' docs describe.

## Plan

1. **`@localess/client`.** `localessTokenType(token)` (`'public' | 'preview' | 'management' | undefined`) and
   `localessTokenProblem(token, { runtime, version })` (why the token cannot be used there, or `undefined`); `localessClient()` throws that
   problem when it is created, judging the runtime by `typeof window`. Every framework package creates its clients through it, so Angular's
   browser `provideLocaless()`, Svelte's `localessInit` in a layout and React's browser `localessInit()` are covered. The fake tokens of
   every package's tests, the e2e mock and the playgrounds become prefixed fakes.
2. **Build time, where a package knows a token ships to the browser**, so it fails before the token is in a bundle:
   - `@localess/nuxt`: `token` (public runtime config) must be `pub_`; `serverToken` may be `pub_` or `prv_`. Its runtime plugin checks a
     `token` set with `NUXT_PUBLIC_LOCALESS_TOKEN` after the build. The helpers reach it through `@localess/vue`, which re-exports them.
   - The `localess()` Vite plugin of `@localess/react`: its `token` reaches the browser bundle
     ([browser-token-split.md](browser-token-split.md), part A), so it must be `pub_` until a server-only `serverToken` exists. The Vite
     plugin of `@localess/vue` takes no token, and `@localess/svelte` has none.
   - `@localess/astro` stays server-only (`pub_` or `prv_`) until it gets a browser client.
3. **The e2e mock and harness.** The mock answers a token of the wrong shape with `401`, as the platform does, and keeps refusing `mgt_` on
   the CDN. The build check searches every file a browser loads for any `prv_` token, not only the fixture's.
4. **Docs.** Each package's agent docs, `CHANGELOG.md`, rule 2 of `CLAUDE.md` and ADR 001.

Then [playground-drafts.md](playground-drafts.md) adds Preview tokens to six server configs with this guard in place.
